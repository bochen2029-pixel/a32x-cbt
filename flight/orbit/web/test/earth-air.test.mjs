// The air the globe is seen through (earth-air.js): its tables against the same air worked out finely, energy kept, and
// what a sky does by the hour: the blue overhead after sunset that ozone makes, the Earth's shadow and the pink belt
// over it, and an exposure that opens as the light goes. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIR, AirTables, EXPOSE, exposure, horizonMu, sunOfU, sunShare, sunU, toHalf, transmittanceDirect } from '../src/earth-air.js';
import { SETTINGS, TIERS } from '../src/quality.js';

const A = new AirTables(), D = Math.PI / 180;
const look = (T, sunEl, el, az, alt = 3, n = 40) => {   // the sky's light, az from the Sun's, for sunlight of 1
  const mus = Math.sin(sunEl * D), mu = Math.sin(el * D), nu = Math.cos(el * D) * Math.cos(sunEl * D) * Math.cos(az * D) + mu * mus;
  return T.ray(alt, mu, mus, nu, n);
};

test('the transmittance table is the air worked out finely, to a hundredth', () => {
  for (const h of [0, 100, 1000, 5000, 12000, 30000, 60000]) for (const mu of [1, 0.7, 0.3, 0.1, 0.03, 0, 0.6 * horizonMu(h)]) {
    const ref = transmittanceDirect(h, mu, 3000), got = A.sun(h, Math.max(mu, horizonMu(h) + 0.01), [0, 0, 0]);
    if (mu <= horizonMu(h) + 0.01) continue;
    ref.forEach((r, c) => assert.ok(Math.abs(r - got[c]) < 0.01, `${h} m, ${mu}: ${got[c]} for ${r}`));
  }
});

test('straight up, the air is as thick as its scale heights make it, by the sum done on paper', () => {
  // an exponential of scale height H holds as much as H metres of its foot; ozone's tent, half its base times its height, 15 km
  const T = A.sun(0, 1, [0, 0, 0]);
  AIR.rayleigh.forEach((r, c) => {
    const want = Math.exp(-(r * 8000 + AIR.mie[c] * (1 + AIR.absorbed) * 1200 + AIR.ozone[c] * 15000));
    assert.ok(Math.abs(T[c] / want - 1) < 0.004, `colour ${c}: ${T[c]} for ${want}`);
  });
});

test('the Earth\'s shadow climbs as the Sun sinks, to the height the geometry gives', () => {
  for (const el of [-2, -5, -9]) {
    const top = 6371000 * (1 / Math.cos((el + 0.27) * D) - 1), mus = Math.sin(el * D);   // where the line to the Sun's upper edge just clears the ground
    assert.equal(A.sun(0.8 * top, mus, [0, 0, 0])[0], 0, `${(0.8 * top / 1000).toFixed(1)} km up with the Sun ${el} deg down`);
    assert.ok(A.sun(1.3 * top + 4000, mus, [0, 0, 0])[0] > 0, `${((1.3 * top + 4000) / 1000).toFixed(1)} km up`);
  }
});

test('each tier\'s steps along a ray give its light within a twentieth of four hundred steps', () => {
  for (const t of TIERS) {
    const n = SETTINGS[t].earth.viewSteps;
    for (const [alt, el, az, sunEl] of [[3, 90, 0, 38], [3, 10, 180, 38], [3, 30, 90, 10], [5e5, -90, 0, 40], [5e5, -40, 60, 40], [1e4, -15, 120, 30], [3e4, 5, 90, 38]]) {
      const fine = look(A, sunEl, el, az, alt, 400), got = look(A, sunEl, el, az, alt, n);
      fine.forEach((f, c) => assert.ok(Math.abs(got[c] / f - 1) < 0.05, `${t}, ${alt} m, ${el} deg up: ${got[c]} for ${f}`));
    }
  }
});

test('no more light comes down than came in, and scattering more than once adds to scattering once', () => {
  for (const el of [5, 20, 45, 80]) {
    const mus = Math.sin(el * D), S = A.sun(0, mus, [0, 0, 0]), E = A.skyLight(mus);
    for (let c = 0; c < 3; c++) assert.ok(S[c] * mus + E[c] < mus && E[c] > 0, `${el} deg, colour ${c}: ${S[c] * mus + E[c]} of ${mus}`);
  }
  const once = new AirTables({ ...AIR });
  once.multiple.data.fill(0);
  const one = look(once, 40, 90, 0), all = look(A, 40, 90, 0);
  assert.ok(all[2] > one[2] * 1.15 && all[2] < one[2] * 2.5, `blue overhead: ${all[2]} against ${one[2]} from one scattering`);
});

test('ozone keeps the sky blue overhead after sunset', () => {
  const none = new AirTables({ ...AIR, ozone: [0, 0, 0] });
  const with_ = look(A, -4, 90, 0), without = look(none, -4, 90, 0);
  assert.ok(with_[2] / with_[0] > 1.6 * (without[2] / without[0]), `blue over red ${(with_[2] / with_[0]).toFixed(2)}, without ozone ${(without[2] / without[0]).toFixed(2)}`);
  assert.ok(with_[2] > with_[1] && with_[1] > with_[0], 'blue, then green, then red: not purple');
});

test('after sunset the Earth\'s shadow stands dark and blue in the east, a pink belt over it', () => {
  const shadow = look(A, -2, 1.5, 180), belt = look(A, -2, 9, 180), red = (c) => c[0] / c[2];
  assert.ok(belt[0] > 1.6 * shadow[0], `red light: ${belt[0]} in the belt, ${shadow[0]} in the shadow`);
  assert.ok(red(belt) > 1.35 * red(shadow), `the belt is the redder: ${red(belt).toFixed(2)} against ${red(shadow).toFixed(2)}`);
});

test('the sky goes from blue to black on the way up, and the horizon stays bright', () => {
  const up = [0, 5000, 10000, 20000, 30000, 60000].map((h) => look(A, 38, 60, 90, h)[2]);
  for (let i = 1; i < up.length; i++) assert.ok(up[i] < up[i - 1], `${up[i]} over ${up[i - 1]}`);
  assert.ok(up[4] < 0.05 * up[0], `at 30 km ${(100 * up[4] / up[0]).toFixed(1)} % of the ground's`);
  const h = 30000, rim = Math.asin(-horizonMu(h)) / D;
  assert.ok(look(A, 38, -rim + 0.5, 90, h)[2] > 20 * up[4], 'the band over the horizon');
});

test('the Sun goes in over its own width', () => {
  for (const h of [0, 5e4]) {
    const m = horizonMu(h);
    assert.equal(sunShare(h, m + 0.006), 1);
    assert.equal(sunShare(h, m - 0.006), 0);
    assert.ok(Math.abs(sunShare(h, m) - 0.5) < 1e-9);
  }
  for (let u = 0; u <= 1; u += 0.1) assert.ok(Math.abs(sunU(sunOfU(u)) - u) < 1e-9);
});

test('the exposure is one to two by day, opens as the light goes, never burns out the dawn, and remembers nothing', () => {
  const up = [0, 1, 0], at = (alt, sunEl, az = 180, tilt = 0) => exposure(A, alt, up, [Math.cos(sunEl * D), Math.sin(sunEl * D), 0], [Math.cos(tilt) * Math.cos(az * D), Math.sin(tilt), Math.cos(tilt) * Math.sin(az * D)]);
  for (const [alt, tilt] of [[3, 0], [3000, -0.2], [1e4, -0.2], [5e5, -0.5]]) { const e = at(alt, 38, 180, tilt); assert.ok(e > 0.84 && e < 2.1, `noon from ${alt} m: ${e}`); }
  let last = 0;
  for (const el of [30, 10, 3, 0, -2, -4, -6, -8]) { const e = at(3, el); assert.ok(e >= last * 0.999, `${el} deg: ${e} after ${last}`); last = e; }
  assert.ok(last <= EXPOSE.most && last > 50);
  assert.equal(at(5e5, -20, 0, -0.35), at(5e5, -20, 0, -0.35));
  // from orbit through the minutes before sunrise, looking at the band of light: it is never burnt out
  const alt = 5e5, rim = -Math.acos(6371 / 6871) / D;
  let most = 0;
  for (let el = -20; el >= -30; el -= 0.5) most = Math.max(most, Math.max(...[0.1, 0.2, 0.35, 0.6].map((e) => look(A, el, rim + e, 0, alt)[1])) * at(alt, el, 0, -0.35));
  assert.ok(most > 0.05 && most < 0.75, `the band at its brightest ${most.toFixed(2)} of sunlight's scale`);
});

test('half floats are written right', () => {
  const back = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return s * (e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15)); };
  for (const v of [0, 1, 0.5, 0.1, 3.14159, 65504, 1e-3, 6.1e-5, 3e-5, 1e-6, -2.5]) assert.ok(Math.abs(back(toHalf(v)) - v) <= Math.max(Math.abs(v) / 2047, 3.1e-8), `${v}: ${back(toHalf(v))}`);
  assert.equal(back(toHalf(1e9)), 65504);
  assert.equal(toHalf(NaN), 0);
});
