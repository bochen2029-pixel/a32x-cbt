// The sound barrier on the page, its sums (boom-math.js, boom-hud.js): the core's names and its craft are the page's; the
// fronts stand where sound could have got to and go over a listener when the core says the boom comes; the vapour is the air's;
// the shake is bounded, the same twice, and less for whoever asks for less. The last two run on the built core. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOM_OUT, EARS, EAR_OUT, KIND, ears } from '../src/boom-hud.js';
import {
  CALM, Flown, LENGTH, MODES, NEAR_AT, NOSE, NearShocks, SECTIONS, SHAKE_MOST, SHOCKS, SPECKS, TABLE, TAIL, airy, blowOf, boomLines, condense, coneShape, draw, frontGrid, gone, grown, grownBy, hides, holds, indexStep, j1,
  machWords, mistTable, nearShocks, reach, reached, ringOf, scatter, sections, shake, shockOf, spread, strikes, water,
} from '../src/boom-math.js';
import { Core, START } from '../src/core.js';
import * as S from '../src/craft-shape.js';
import { add, bodyAxes, dot, length, scale, siteAxes, sub, unit } from '../src/frames.js';
import { lowPass } from '../tools/boom-pilot.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, '..', '..', 'core', name), 'utf8');
const bare = (name) => read(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const camel = (n) => n.toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const skip = !existsSync(built) && `no module at ${built}: build it first`;
const start = async () => { const c = new Core(await createRequire(import.meta.url)(built)()); c.reset(START); c.addBlock('boom', '_oc_boom_out', '_oc_boom_out_len', BOOM_OUT); return c; };

test('the ears\' readouts, their number, the kinds of wave and the craft\'s length are orbit_boom.h\'s', () => {
  const h = bare('orbit_boom.h'), body = h.slice(h.indexOf('OC_BOOM_EAR_ON = 0'), h.indexOf('OC_BOOM_EAR_COUNT'));
  assert.deepEqual(EAR_OUT, [...body.matchAll(/\bOC_BOOM_EAR_([A-Z_]+)\b/g)].map((m) => camel(m[1].replace(/_(DEG|M)$/, ''))));
  assert.equal(EARS, Number(h.match(/#define OC_BOOM_EARS\s+(\d+)/)[1]));
  assert.equal(LENGTH, Number(h.match(/#define OC_BOOM_LENGTH_M\s+([\d.]+)/)[1]));
  assert.ok(Math.abs(LENGTH - S.LENGTH) < 1e-9 && NOSE === S.NOSE, 'the page\'s craft is as long');
  assert.deepEqual(KIND, Object.fromEntries([...h.matchAll(/OC_BOOM_KIND_([A-Z])([A-Z]*) = (\d)/g)].map((m) => [(m[1] + m[2]).toLowerCase(), Number(m[3])])));
});

// The core reckons the boom from the craft's area at each metre and how much of its planform is ahead: held here to the shape
// that is drawn, square cuts through the skin and the fins, so that a craft redrawn is a boom reckoned again.
test('the core\'s table of the craft\'s area and planform is the craft that is drawn', () => {
  const src = read('boom_ray.cpp'), table = (name) => src.match(new RegExp(`const double ${name}\\[STATIONS\\] = \\{([^}]*)\\}`))[1].split(',').map(Number);
  const AREA = table('AREA'), PLAN = table('PLAN'), N = 1500;
  const skin = (x) => { const s = S.halfSpan(x); let a = 0; for (let i = 0; i < N; i++) { const h = S.surfaces(x, -s + (2 * s * (i + 0.5)) / N); a += ((h.top - h.bottom) * 2 * s) / N; } return a; };
  const fins = (x) => {   // two, as thick as they are drawn, and no more of them than stands clear of the body
    let a = 0;
    for (let i = 0; i < N; i++) {
      const h = (i + 0.5) / N, c = (S.finLeading(h) - x) / (S.finLeading(h) - S.finTrailing(h)), m = S.finAt(c, h);
      if (c <= 0 || c >= 1 || (x > S.TAIL && m[1] < S.topY(x, m[2]))) continue;
      a += (length(sub(S.finAt(c, h, 1), S.finAt(c, h, -1))) * S.FIN.height) / N;
    }
    return 2 * a;
  };
  const plan = (d) => { let a = 0; for (let i = 0; i < N; i++) a += (2 * S.halfSpan(S.NOSE - (d * (i + 0.5)) / N) * d) / N; return a; };
  assert.equal(AREA.length, 35);
  const whole = plan(S.NOSE - S.TAIL);
  for (let d = 0; d < 35; d++) {
    const x = S.NOSE - d, on = x >= S.TAIL, want = on ? (d === 0 ? 0 : skin(x) + fins(x)) : 2 * Math.PI * S.BELL.exit ** 2 + fins(x);
    assert.ok(Math.abs(AREA[d] - want) < 0.05, `${d} m from the nose: ${AREA[d]} m2 in the core, ${want.toFixed(2)} drawn`);
    assert.ok(Math.abs(PLAN[d] - (on ? plan(d) / whole : 1)) < 0.002, `${d} m: ${PLAN[d]} of the planform, ${(on ? plan(d) / whole : 1).toFixed(4)} drawn`);
  }
});

// A craft redrawn once left the cloud reading a fin that was gone, and the page black at Mach 0.98. The cloud is cut by the
// craft's own depth now; what it still reads of the shape is the body it hugs.
test('the cloud over the wings hugs the body that is drawn, whatever it is', () => {
  const at = sections();
  assert.ok(at.length === SECTIONS && at.flat().every(Number.isFinite), 'a section is not a number');
  for (let x = 6; x > S.TAIL; x -= 0.75) {
    const i = Math.floor(S.NOSE - x), f = S.NOSE - x - i, h = at[i].map((v, k) => v + (at[i + 1][k] - v) * f), top = S.topY(x, 0), low = S.lowY(x, 0);
    assert.ok(Math.abs(h[0] + h[1] - top) < 0.12 && Math.abs(h[0] - h[1] - low) < 0.12, `${x} m: the body from ${low.toFixed(2)} to ${top.toFixed(2)}, the cloud's from ${(h[0] - h[1]).toFixed(2)} to ${(h[0] + h[1]).toFixed(2)}`);
    assert.ok(Math.abs(h[2] - S.fuselageWidth(x)) < 0.1, `${x} m: ${h[2]} m wide, not ${S.fuselageWidth(x)}`);
  }
  assert.ok(SHOCKS.bow.at === S.NOSE && Math.abs(SHOCKS.tail.at - S.MOUTH) < 1e-9 && SHOCKS.wing.at === S.CRANK && SHOCKS.canopy.at > S.CRANK, 'the shocks stand on it: nose, canopy, wing, bells');
});

// A craft flown by numbers: straight along +y at h, its Mach number as told.
const flat = (machAt, seconds, h = 5000, a = 320, step = 0.05) => {
  const f = new Flown({ span: 60 });
  let y = 0;
  for (let t = 0; t <= seconds + 1e-9; t += step) { const m = machAt(t); f.add({ t, P: [0, y, h], dir: [0, 1, 0], fwd: [0, 1, 0], mach: m, a, wind: [0, 0, 0] }); y += machAt(t + step / 2) * a * step; }
  return f;
};
const plain = new NearShocks(NEAR_AT.map((r) => ({ dp: 1000 / r ** 0.75, length: LENGTH, lead: 0 })));

test('the front is the sound sent out: straight and steady a cone at asin(1/M) from the nose, square to its rays', () => {
  const M = 1.5, f = flat(() => M, 6), t = 6, n = f.newest, tip = add(n.P, scale(n.fwd, NOSE));
  const mu = Math.asin(1 / M), rings = 12, around = 9, out = { pos: new Float64Array(3 * rings * around), nor: new Float64Array(3 * rings * around), dp: new Float64Array(rings * around), age: new Float64Array(rings * around) };
  assert.equal(frontGrid(f, t, 'bow', plain, [0, 0, 1], tip, rings, around, out), rings);
  for (let i = around; i < rings * around; i++) {
    const p = [out.pos[3 * i], out.pos[3 * i + 1], out.pos[3 * i + 2]], back = -p[1], r = Math.hypot(p[0], p[2]);
    assert.ok(Math.abs(Math.atan2(r, back) - mu) < 1e-3, `${((Math.atan2(r, back) * 180) / Math.PI).toFixed(3)} degrees off its axis, not ${((mu * 180) / Math.PI).toFixed(3)}`);
    const nn = [out.nor[3 * i], out.nor[3 * i + 1], out.nor[3 * i + 2]];
    assert.ok(Math.abs(dot(nn, unit(p))) < 1e-3 && Math.abs(length(nn) - 1) < 1e-6, 'its normal is not square to it');
  }
});

test('through Mach 1 the front begins as a disc about the craft, grows by the three halves\' power, and closes on the way', () => {
  const k = 0.02, a = 320, f = flat((t) => 0.96 + k * t, 14, 5000, a), t1 = 2;   // through Mach 1 at 2 s
  const got = f.fast();
  assert.ok(got.begun && !got.ended && Math.abs(got.from - t1) < 1e-6);
  const widest = (t) => { let m = 0; for (let i = 0; i <= 400; i++) m = Math.max(m, ringOf(f.at(t1 + ((t - t1) * i) / 400), t, 'bow', plain).r); return m; };
  const law = (T) => ((2 * a * T) / 3) * Math.sqrt((2 * k * T) / 3);   // sound's a (T - x) at sqrt(2 k x) off the way, at its widest x = T / 3, while the Mach number is near 1
  for (const T of [0.5, 1, 2]) {
    assert.ok(Math.abs(widest(t1 + T) / law(T) - 1) < 0.02, `after ${T} s ${widest(t1 + T).toFixed(1)} m out, not ${law(T).toFixed(1)}`);
    assert.ok(Math.abs(reach(T, a, k) / law(T) - 1) < 1e-9 && Math.abs(reached(law(T), a, k) / T - 1) < 1e-9, 'and the camera waits by the same law');
  }
  assert.ok(Math.abs(ringOf(f.at(got.from), t1 + 2, 'bow', plain).r) < 0.5, 'the first moment\'s sound is on the way itself: the front is closed');
  // and one that slows below Mach 1 lets go of it: the front goes on, ahead of the craft
  const g = flat((t) => 1.05 - 0.02 * t, 8, 5000, a), e = g.fast(), last = ringOf(g.at(e.to), 8, 'bow', plain);
  assert.ok(e.ended && last.c[1] > g.newest.P[1] + NOSE + 5, 'the front runs on ahead without it');
});

test('a shock new made stands on what makes it, and then gains on sound as the core has it', { skip }, async () => {
  const core = await start();
  while (core.boom.mach < 1.05) core.step(10);
  const near = nearShocks(core);
  assert.ok(near.at(64).lead > 3 && near.at(64).length > LENGTH + 5, `the core has the bow shock ${near.at(64).lead.toFixed(1)} m ahead 64 m out`);
  const whole = near.at(64);
  near.grown = grownBy(0);
  for (const which of Object.keys(SHOCKS)) assert.equal(shockOf(which, near, 64).off, 0, `${which}: ahead of itself at Mach 1`);
  assert.equal(near.at(64).length, LENGTH);
  near.grown = grownBy(8);
  assert.ok(Math.abs(near.at(64).lead / whole.lead - 1) < 1e-9 && shockOf('bow', near, 64).off > shockOf('canopy', near, 64).off && shockOf('canopy', near, 64).off > shockOf('tail', near, 64).off, 'long after, the core\'s own, drawn out evenly');
  assert.ok(shockOf('canopy', near, 500).dp === 0 && shockOf('wing', near, 500).dp === 0 && shockOf('tail', near, 500).dp > 0, 'the canopy\'s and the wing\'s have run into the others');
});

const airAt = (z) => { const T = z < 11000 ? 288.15 - 0.0065 * z : 216.65; return [T, z < 11000 ? 101325 * (T / 288.15) ** 5.2559 : 22632 * Math.exp(-(z - 11000) / 6341.6)]; };

test('what is cold enough rains: dense and white low down, a veil at 7 km, a ghost at 10, nothing in dry air or slow', () => {
  const at = (z, M, q) => { const [T, p] = airAt(z); return condense(z, M, T, p, 0.045, q); }, hidden = (c) => 1 - Math.exp(-0.5 * 12 * c.mist);   // through 12 m of it, half as thick in the mean as at the shock
  assert.ok(Math.abs(holds(288.15, 101325) - 0.0107) < 3e-4, `air at 15 C holds ${holds(288.15, 101325)}`);
  const low = at(300, 0.98), climb = at(7455, 1), high = at(10000, 1);
  assert.ok(low.dew > 0.5 && low.dew < 0.9, `${low.dew} of what it holds`);
  assert.ok(hidden(low) > 0.9 && hidden(climb) > 0.1 && hidden(climb) < 0.5 && hidden(high) > 0.02 && hidden(high) < 0.2, `${hidden(low)}, ${hidden(climb)} and ${hidden(high)} hidden`);
  const [T, p] = airAt(300);
  assert.equal(at(300, 0.98, 0.0002).mist, 0, 'dry air rained');
  assert.equal(at(300, 0.5).mist, 0, 'at Mach 0.5');
  assert.ok(low.liquid > 0 && low.liquid < (water(300, T, p) * p) / (287.05 * T), 'more came out than was in');
  assert.equal(coneShape(0.85).on, 0);
  assert.equal(coneShape(1.1).on, 0);
  assert.ok(coneShape(0.99).on > 0.9 && coneShape(0.99).wide > coneShape(0.93).wide && coneShape(1).wide < 1.6 * (S.SPAN / 2), 'widest at Mach 1, half as wide again as the wing');
  let back = 0;
  for (let M = 0.9; M < 1.06; M += 0.005) { const x = coneShape(M).shock; assert.ok(x <= back + 1e-9 && x > -16, `the shock went forward at Mach ${M.toFixed(3)}`); back = x; }
});

test('the drops grow by what diffuses to them, take no more than there is, and bend the light as their size says', () => {
  const [T, p] = airAt(300), D = spread(T, p), liquid = 0.003;
  // young, the square of the radius goes as the time, 2 D (what is too much) t / (water's density); old, all of it is in them
  const young = grown(liquid, D, 0.0005), all = Math.cbrt((3 * liquid) / (4 * Math.PI * 1000 * SPECKS));
  assert.ok(Math.abs(young ** 2 / ((2 * D * liquid * 0.0005) / 1000) - 1) < 0.02, `${young}`);
  assert.ok(Math.abs(grown(liquid, D, 60) / all - 1) < 1e-3 && grown(liquid, D, 0.045) < all && grown(liquid, D, 0.045) > grown(liquid, D, 0.02));
  // twice its shadow for a large drop, next to nothing for one smaller than the wave, over three times between
  const wave = 0.55e-6;
  assert.ok(Math.abs(hides(40e-6, wave) - 2) < 0.05 && hides(0.02e-6, wave) < 0.02);
  let most = 0;
  for (let q = 0.1e-6; q < 2e-6; q += 0.01e-6) most = Math.max(most, hides(q, wave));
  assert.ok(most > 3.1 && most < 3.2, `at most ${most}`);
  // Bessel's J1 and its first nought, and so the corona's first dark ring, 0.61 of a wave over the radius off the Sun: red's outside blue's
  assert.ok(Math.abs(j1(1) - 0.4400505857) < 1e-9 && Math.abs(j1(3.8317059702)) < 1e-9 && airy(3.8317) < 1e-4 && Math.abs(airy(0) - 1) < 1e-9);
  const dark = (r, w) => { let least = 1e9, where = 0; for (let a = 0.02; a < 0.4; a += 0.0005) { const v = scatter(r, w, a) - scatter(0.02e-6, w, a); if (v < least && a < (0.9 * w) / r) { least = v; where = a; } } return where; };
  for (const w of [0.465e-6, 0.61e-6]) assert.ok(Math.abs(Math.sin(dark(4e-6, w)) / ((0.61 * w) / 4e-6) - 1) < 0.03, `dark at ${dark(4e-6, w)} rad`);
  // the table the picture reads: nothing at the shoulder, thickest at the shock, brighter toward the Sun than away from it
  const c = condense(300, 1, T, p), t = mistTable(c, spread(c.T, p * 0.67), 0.045), of = (i, j, n) => t[4 * (j * TABLE.across + i) + n], last = TABLE.across - 1;
  assert.ok(t.every(Number.isFinite) && of(0, 5, 3) === 0);
  for (let i = 1; i <= last; i++) assert.ok(of(i, 0, 3) >= of(i - 1, 0, 3) * 0.75, 'it thins on its way');
  assert.ok(Math.abs(of(last, 0, 3) / c.mist - 1) < 0.1 && of(last, 3, 1) > 3 * of(last, 40, 1));
});

test('the shake is bounded whatever is put in, the same twice, rings down, and is an eighth for whoever asks for less', () => {
  const hard = { rms: 5, blows: [{ t: 1, g: 60 }, { t: 1.1, g: 60 }] };
  let most = 0, shift = 0;
  for (let t = 0; t < 8; t += 0.004) { const s = shake(t, hard); for (const k of ['pitch', 'yaw', 'roll']) most = Math.max(most, Math.abs(s[k])); for (const k of ['x', 'y', 'z']) shift = Math.max(shift, Math.abs(s[k])); }
  assert.ok(most <= SHAKE_MOST.turn && most > 0.8 * SHAKE_MOST.turn && shift <= SHAKE_MOST.shift, `${most} rad, ${shift} m`);
  assert.deepEqual(shake(3.21, hard), shake(3.21, hard));
  const real = { rms: 0.2, blows: [{ t: 1, g: blowOf(2300) }] };
  let a = 0, b = 0;
  for (let t = 0; t < 6; t += 0.004) { a = Math.max(a, Math.abs(shake(t, real).pitch)); b = Math.max(b, Math.abs(shake(t, { ...real, calm: true }).pitch)); }
  assert.ok(Math.abs(b / a - CALM) < 1e-6 && a > 0.01, `${((a * 180) / Math.PI).toFixed(2)} degrees, ${((b * 180) / Math.PI).toFixed(2)} for less motion`);
  const after = (t0, t1) => { let m = 0; for (let t = t0; t < t1; t += 0.004) m = Math.max(m, Math.abs(shake(t, { blows: [{ t: 1, g: 2.5 }] }).pitch)); return m; };
  assert.equal(after(0, 0.99), 0, 'it shook before it was struck');
  assert.ok(after(4, 5) < 0.1 * after(1, 2), 'it does not ring down');
  assert.ok(MODES.every((m) => m.f > 3 && m.f < 25 && m.damp > 0), 'the hull\'s own low modes');
  for (let i = 0; i < 500; i++) { const v = draw(3, i); assert.ok(v >= 0 && v < 1); }
});

// What GLSL leaves undefined some cards do and some do not: a smoothstep from high to low, a power of what may be under nought.
// (That a loop's texture reads name their level is shaders.test.mjs's.)
test('the sound barrier\'s shaders lean on nothing GLSL leaves undefined', () => {
  const src = readFileSync(join(here, '..', 'src', 'boom-draw.js'), 'utf8'), steps = [...src.matchAll(/smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)], powers = [...src.matchAll(/(?<![.\w])pow\(\s*([^,]*)/g)];
  assert.ok(steps.length > 8 && powers.length > 1, 'there is something to look at');
  for (const [all, a, b] of steps) assert.ok(Number(a) < Number(b), `${all} runs from high to low`);
  for (const [all, base] of powers) assert.match(base, /^(max|clamp|abs)\(/, `${all}...: what if it is under nought?`);
});

test('light: a shock\'s step in the index, and the words', () => {
  // at 7.5 km, a shock of 1,100 Pa in 38.9 kPa of air at 0.56 kg/m3: 1 + 2.77e-4 x 0.46, stepped by 2 %
  assert.ok(Math.abs(indexStep(1110, 38900, 0.565) - 2.6e-6) < 1e-7, `${indexStep(1110, 38900, 0.565)}`);
  const w = machWords({ crossUp: 1, crossAlt: 7455, crossTas: 310.4, crossTemp: 239.8 });
  assert.equal(w.title, 'MACH 1');
  assert.deepEqual(w.lines, ['7,455 m up, −33 °C', 'sound goes 310 m/s here, 340 at the runway']);
  assert.equal(machWords({ crossUp: 1, crossAlt: 290, crossTas: 339.2, crossTemp: 286.3 }).lines[1], 'sound goes 339 m/s here, 1,221 km/h', 'low down the runway\'s is no news');
  assert.equal(boomLines({ mach: 0.5 }, { alt: 1000, onGround: 0 }).length, 0);
});

// ---- on the core ------------------------------------------------------------------------------------

// A pilot's low pass by the pilot's own controls (tools/boom-pilot.mjs): full throttle, 300 m, south-east from 17C.
const hands = () => ({ pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 1 });

test('the front the page draws goes over a listener when the core says the boom is there', { skip }, async () => {
  const core = await start(), f = new Flown({ span: 20 });
  const fly = lowPass(core, hands());
  while (core.boom.mach < 1.06 && core.s.crashed === 0 && core.s.t < 200) fly(5);
  assert.ok(core.boom.crossings === 1 && core.s.alt > 200, `Mach ${core.boom.mach} at ${core.s.alt} m`);
  // the listener: 2 km ahead of the craft and 150 m to the side, on the ground
  const s0 = core.s, axes = bodyAxes([s0.qw, s0.qx, s0.qy, s0.qz]), go = unit([axes.fwd[0], axes.fwd[1], 0]);
  const E = add([s0.siteE, s0.siteN, 0], add(scale(go, 2000), scale([go[1], -go[0], 0], 150)));
  const o = siteAxes(START.lat, START.lon), up = unit(add(add(scale(o.east, E[0]), scale(o.north, E[1])), scale(o.up, E[2] + 6371000)));
  core.m._oc_boom_ear(1, (Math.asin(up[2]) * 180) / Math.PI, (Math.atan2(up[1], up[0]) * 180) / Math.PI, 0);
  const R = 6371000, C = [dot(scale(up, R), o.east), dot(scale(up, R), o.north), dot(scale(up, R), o.up) - R];
  let core1 = null, page1 = null, was = null;
  while (core.s.t < s0.t + 14 && !(core1 && page1)) {
    fly(5);
    const s = core.s, ax = bodyAxes([s.qw, s.qx, s.qy, s.qz]), a = (s.alpha * Math.PI) / 180, b = (s.beta * Math.PI) / 180;
    const dir = unit(add(add(scale(ax.fwd, Math.cos(a) * Math.cos(b)), scale(ax.right, Math.sin(b))), scale(ax.down, Math.sin(a) * Math.cos(b))));
    f.add({ t: s.t, P: [s.siteE, s.siteN, s.siteU], dir, fwd: ax.fwd, mach: core.boom.mach, a: core.boom.sound, wind: [0, 0, 0] });
    const e = ears(core)[1];
    if (e.heard > 0 && !core1) core1 = e;
    const near = nearShocks(core), way = f.fast();
    near.grown = way && way.begun ? grownBy(s.t - way.from) : 1;
    const g = gone(f, C, s.t, 'bow', near), now = Boolean(g && g.ago > 0);
    if (was === false && now) page1 = { t: s.t - g.ago, dp: 2 * g.dp };
    was = now;
  }
  assert.ok(core1 && page1, `the core ${core1 ? 'heard' : 'did not hear'} it, the page's front ${page1 ? 'went over' : 'did not go over'}`);
  console.log(`  the core: ${core1.lastT.toFixed(3)} s, ${core1.lastDp.toFixed(0)} Pa; the front drawn: ${page1.t.toFixed(3)} s, ${page1.dp.toFixed(0)} Pa`);
  assert.ok(Math.abs(page1.t - core1.lastT) < 0.02, `${(1000 * (page1.t - core1.lastT)).toFixed(0)} ms apart`);
  assert.ok(Math.abs(page1.dp / core1.lastDp - 1) < 0.1, 'and as hard');
  // and the dust goes up where and when it strikes: the ray straight down, from the moment it left
  const s = f.at(core1.nextLeftT || page1.t - 1.2), k = strikes(s, s.P[2] + (s.P[0] ** 2 + s.P[1] ** 2) / (2 * R), 0, [0, 0, 1]);
  assert.ok(k && k.t > s.t && Math.abs(length(sub(k.p, add(s.P, scale(s.fwd, NOSE)))) / (k.t - s.t) / s.a - 1) < 0.01, 'its way over its time is the speed of sound');
});

test('the readouts near Mach 1 are numbers the pilot can use, and the block is read whole', { skip }, async () => {
  const core = await start();
  assert.equal(core.m._oc_boom_ears_out_len(), EARS * EAR_OUT.length);
  const e = ears(core);
  assert.equal(e.length, EARS);
  assert.ok(e[0].on === 1 && e[0].height > 1 && e[0].height < 2.5 && e[1].on === 0, 'someone stands by the runway from the start');
  while (core.s.t < 97) core.step(50);
  const lines = boomLines(core.boom, core.s);
  assert.match(lines[0], /SOUND Mach 1 in \d+ m\/s   sound 31\d m\/s at −3\d °C   buffet 0\.0\d g/);
  while (core.s.t < 215) core.step(50);
  assert.match(boomLines(core.boom, core.s)[1], /BOOM  \d+ Pa on the ground \d+ km on, in \d+ s   heard \d+ km left to \d+ right/);
});

test('what opens over everything stays to be seen while the show of Mach 1 hides the instruments', () => {
  // START AT pressed as the craft went through Mach 1 opened a menu nobody could see, and the flight stood still under it
  const spared = (text, from) => text.slice(text.indexOf(from)).match(/:not\(([^)]*)\)/)[1].split(/,\s*/);
  const shows = spared(readFileSync(new URL('../src/boom-view.js', import.meta.url), 'utf8'), '#hud.hush > '), clear = spared(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), 'body.clear #hud');
  assert.ok(clear.length >= 6);
  for (const id of [...clear, '#guard-sign', '#task']) assert.ok(shows.includes(id), `${id} goes with the instruments`);
});
