// The planets (sky-planets.js) against JPL's Horizons, the Milky Way's map (sky-milky.js) in its right place among the
// stars, and the air's bending of the Sun's light at the horizon (sky-model.js). MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noiseBlocks } from '../src/earth-noise.js';
import { HALF, galactic, paintMilkyWay } from '../src/sky-milky.js';
import { bending, sunSeen } from '../src/sky-model.js';
import { PLANETS, planetSeen } from '../src/sky-planets.js';

const D = Math.PI / 180;
const apart = (ra, dec, s) => Math.acos(Math.min(1, Math.sin(s.dec) * Math.sin(dec * D) + Math.cos(s.dec) * Math.cos(dec * D) * Math.cos(s.ra - ra * D))) / D;

test('the planets are where Horizons has them, to a twelfth of a degree, and as bright to a third of a magnitude', () => {
  // ssd.jpl.nasa.gov/api/horizons.api, astrometric place from the Earth's centre, 2026-11-13 12:00 UT: ra, dec (deg), V
  const horizons = { mercury: [213.08756, -11.16237, 0.371], venus: [200.13343, -10.40381, -4.772], mars: [147.2122, 15.20076, 0.67], jupiter: [147.79986, 13.7871, -2.075], saturn: [8.58931, 0.82135, 0.523] };
  for (const p of PLANETS) {
    const s = planetSeen(p, 2461358), [ra, dec, v] = horizons[p];
    assert.ok(apart(ra, dec, s) < 1 / 12, `${p} ${(60 * apart(ra, dec, s)).toFixed(1)} minutes of arc off`);
    assert.ok(Math.abs(s.v - v) < 0.33, `${p} V ${s.v.toFixed(2)} for ${v}`);
  }
});

test('the galaxy\'s axes are the IAU\'s: its centre in Sagittarius, its pole in Coma', () => {
  const eq = (v) => [((Math.atan2(v[1], v[0]) / D) + 360) % 360, Math.asin(v[2]) / D];
  const [ra, dec] = eq(galactic(0, 0)), [pr, pd] = eq(galactic(1, Math.PI / 2));
  assert.ok(Math.abs(ra - 266.405) < 0.01 && Math.abs(dec + 28.936) < 0.01, `${ra}, ${dec}`);
  assert.ok(Math.abs(pr - 192.859) < 0.01 && Math.abs(pd - 27.128) < 0.01);
  const [cr, cd] = eq(galactic(133.61 * D, -31.33 * D));   // the Triangulum galaxy, M33, 1h33.9m +30d39m, as a third place
  assert.ok(Math.abs(cr - 23.46) < 0.05 && Math.abs(cd - 30.66) < 0.05, `${cr}, ${cd}`);
});

test('the Milky Way is brightest toward its centre, split by a dark rift, and dark away from its plane', () => {
  const m = paintMilkyWay(noiseBlocks(32), 720), at = (l, b, r = 2) => {
    let s = 0, n = 0;
    for (let y = Math.round((HALF - b - r) * 2); y < (HALF - b + r) * 2; y++) for (let x = Math.round((180 - l - r) * 2); x < (180 - l + r) * 2; x++) { const v = m.data[(y * m.w + ((x + m.w) % m.w)) * 4 + 1] / 255; s += v * v; n++; }
    return s / n;
  };
  const wide = (l, b, r) => at(l, b, r);
  assert.ok(wide(0, -4, 5) > 2.5 * wide(180, 0, 6), `the centre ${wide(0, -4, 5).toFixed(3)}, the other way ${wide(180, 0, 6).toFixed(3)}`);
  assert.ok(wide(0, -5, 3) > 1.8 * Math.max(wide(38, -5, 3), wide(-38, -5, 3)), `the bulge ${wide(0, -5, 3).toFixed(3)} beside ${wide(38, -5, 3).toFixed(3)} and ${wide(-38, -5, 3).toFixed(3)}`);
  assert.ok(wide(90, 40, 5) < 0.02 && wide(-90, 38, 5) < 0.02, 'nothing far from the plane');
  assert.ok(at(280.5 - 360, -32.9, 1.5) > 4 * at(280.5 - 360 + 20, -32.9, 1.5) + 0.02, 'the Large Magellanic Cloud');
});

test('the air bends a level ray 0.59 degrees at the ground, a grazing one twice that from orbit, and none overhead', () => {
  assert.ok(Math.abs(bending(0, 0) / D - 0.59) < 0.02, `${bending(0, 0) / D}`);
  const graze = -Math.sqrt(1 - (6371000 / 6871000) ** 2);
  assert.ok(Math.abs(bending(5e5, graze) / bending(0, 0) - 2) < 0.02);
  assert.ok(bending(0, 1) < 1e-12 && bending(5e5, 0) < 1e-20);
  assert.ok(Math.abs(bending(0, Math.sin(10 * D)) / D - 0.0885) < 0.006, `5.3 minutes of arc at 10 degrees: ${(60 * bending(0, Math.sin(10 * D)) / D).toFixed(2)}`);
  assert.ok(Math.abs(bending(3000, 1e-7) - bending(3000, -1e-7)) < 1e-6, 'and nothing jumps at the level');
});

test('so the Sun is up a little before it is, and never moved when it is high', () => {
  const up = [0, 0, 1], sun = (el) => [Math.cos(el * D), 0, Math.sin(el * D)], seen = (alt, el) => Math.asin(sunSeen(alt, up, sun(el))[2]) / D;
  assert.ok(seen(0, -0.5) > 0 && seen(0, -0.5) < 0.2, `half a degree under, it is seen at ${seen(0, -0.5)}`);
  assert.ok(Math.abs(seen(0, 50) - 50) < 0.02);
  const limb = -Math.acos(6371 / 6871) / D;
  assert.ok(seen(5e5, limb - 1) > limb, 'from orbit it shows a degree after it has gone');
  assert.ok(seen(5e5, limb - 1.4) <= limb + 0.001, 'and not much more');
  const squash = seen(5e5, limb - 0.6) - seen(5e5, limb - 0.86);
  assert.ok(squash < 0.13, `its 0.27 degrees flattened to ${squash.toFixed(3)}`);
});
