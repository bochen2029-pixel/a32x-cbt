// tools/play.mjs, the page played by real keys in the flight's own time: a key held for a second means what it means to a person,
// however slowly this machine draws, and a frame that is not painted is flown like one that is. Skipped without a built page or
// without Playwright and its Chromium. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { play } from '../../tools/play.mjs';

const page = fileURLToPath(new URL('../../build-web/index.html', import.meta.url));
let browser = true;
try { createRequire(import.meta.url)('playwright'); } catch { browser = false; }
const why = !existsSync(page) ? 'no built page: run tools/build.mjs' : !browser ? 'Playwright is not installed' : false;

test('a second of a key is a second of flight, painted or not', { skip: why, timeout: 300000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), 'play-')), x = await play({ page, size: [640, 400], out });
  try {
    await x.tap(' ');                                   // the controls, from the title
    await x.run(1);
    const lever = () => x.p.evaluate(() => window.orbitSketch.ctx.input.hands.throttle);
    const t0 = (await x.truth()).t;
    await x.hold('=', 1);
    assert.ok(Math.abs(await lever() - 0.6) < 0.03, `the throttle goes up 0.6 in a second (input.js): ${await lever()}`);
    const t1 = (await x.truth()).t;
    assert.ok(Math.abs(t1 - t0 - 1) < 0.05, `${(t1 - t0).toFixed(2)} s of flight in a second`);
    // the same second twice from the same place, painted and not: the same flight to the last bit
    const again = async (paint) => {
      await x.start(2);
      await x.p.evaluate(() => { window.orbitSketch.state.debt = 0; });
      await x.down('d');
      if (paint) await x.p.evaluate(() => window.playClock.run(12, 20, true)); else await x.p.evaluate(() => window.playClock.run(12, 20, false));
      await x.up('d');
      return x.p.evaluate(() => [window.orbitSketch.core.hash(), window.orbitSketch.core.s.t, window.orbitSketch.core.s.roll]);
    };
    const unseen = await again(false), seen = await again(true);
    assert.deepEqual(seen, unseen);
    assert.ok(unseen[2] > 0.3, `D banks it to the right: ${unseen[2]}`);
    // what it says of a small window: nothing over the craft; and a picture is a picture
    assert.ok((await x.covered()).share < 0.02, JSON.stringify(await x.covered()));
    assert.ok(existsSync(await x.shot('there')));
    assert.match(await x.line(), /^HAND · /);
    assert.deepEqual(x.faults(), []);
  } finally { await x.close(); rmSync(out, { recursive: true, force: true }); }
});
