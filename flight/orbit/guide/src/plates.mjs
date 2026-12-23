// plates.mjs: the photographs. Each is the built page itself at its best tier and at print size, 3,000 by 2,000
// pixels: where the flight is, what the Sun is doing, where the camera stands. A plate is one line here and can be
// taken again from any build: node build-guide.mjs --plates [name,name]. Nothing is retouched. MIT.
//
// Most stand behind the manual's own lens (page.mjs, level): 60 degrees across, held level, the horizon 0.91 of the
// way down the frame, so that the line on the page before and after is the horizon in the picture. The Sun is set by
// the address (?date=): nothing in the flight depends on it, and it is the only light there is.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { frames, launch, open, picture, run, waitSmall, whereabouts } from './page.mjs';

export const SIZE = { width: 1500, height: 1000, deviceScaleFactor: 2, mobile: false };
const HOLD = "o.command('approach'); guide.until('s.portRange < 5'); guide.until('s.t >= 1600');";
const WALK = "const w = o.ctx.walk.v, stand = () => { w.prev = { ...w.core.o }; w.cur = { ...w.core.o }; };";

// query: the page's address; shots: name, what it is, and the lines run in the page to get there.
export const PLATES = [
  { query: 'at=775&date=2026-11-12T10:13Z', shots: [
    { name: 'cover', about: 'sunrise under the Ring, the craft 25 km behind it', run: 'guide.level(-0.3, 118, 0.91, 60, -0.012);' },
    { name: 'ring', about: 'the same sunrise from close behind the craft', run: 'guide.level(0.16, 62);' },
    { name: 'craft', about: 'the craft over the night side, the first light on it', run: "guide.look('chase', 0.92, 0.36, 41); guide.lens(41, 0.04, 0.02);" },
  ] },
  { query: 'at=775', shots: [
    { name: 'screen', about: 'the picture behind the screen’s own page: orbit at one in the afternoon', run: 'guide.level(0.12, 78, 0.91);' },
  ] },
  { query: 'at=36.2&date=2026-11-12T23:33Z', shots: [
    { name: 'runway', about: '17C after sunset, the nose coming up', run: 'guide.level(0.5, 84, 0.88);' },
  ] },
  { query: 'at=99.4&date=2026-11-12T23:05Z', shots: [
    { name: 'mach1', about: 'through Mach 1, the Sun going', run: 'guide.level(2.2, 105, 0.91);' },
  ] },
  { query: 'at=330&date=2026-11-12T23:22Z', shots: [
    { name: 'above', about: 'above the air, the Sun behind the craft', run: 'guide.level(2.6, 70);' },
  ] },
  { query: 'at=775&date=2026-11-12T10:20Z', shots: [
    { name: 'hub', about: 'at the hold point, 300 m off the hub’s port', run: `${HOLD} guide.look('chase', 0.35, 0.05, 62); guide.lens(58);` },
    { name: 'docked', about: 'docked, turning with the wheel', run: "o.command('dock'); guide.until('d.phase === 5', 25); guide.step(500); guide.look('chase', 0.6, -0.25, 95); guide.lens(60);" },
  ] },
  { query: 'at=775&date=2026-11-12T17:00Z', shots: [
    { name: 'deck', about: 'the final burn down onto the flight deck', run: "o.command('deck'); guide.until('k.phase >= 4', 50); guide.until('k.height < 330', 5); guide.look('chase', 0.1, 0.25, 110); guide.lens(60);" },
    { name: 'pad', about: 'at rest on the pad', run: "guide.until('k.phase === 7 && s.auto === 0', 10); guide.until(\"guide.deckFacing('sun') > 0.5\", 25); guide.look('chase', 0.35, 0.08, 88); guide.lens(55);" },
  ] },
  { query: 'walk=floor&date=2026-11-12T17:00Z', shots: [
    { name: 'floor', about: 'on the floor, looking spinward', run: `${WALK} w.core.put(400, -33); o.core.step(3600); w.core.step(3600); stand(); w.look = { heading: 0, pitch: 0.42 };` },
  ] },
  { query: 'walk=lift&date=2026-11-12T17:00Z', shots: [
    { name: 'lift', about: 'in a lift, two kilometres over the floor', run: `${WALK} const at = (use) => w.core.controls({ fwd: 0, right: 0, heading: w.core.o.heading, pitch: 0, run: 0, jump: 0, use }); at(1); w.core.step(1); o.core.step(1); at(0); for (let i = 0; i < 400 && w.core.o.liftR < 3000; i++) { w.core.step(100); o.core.step(100); } stand(); w.look = { heading: 0.35, pitch: -0.3 };` },
  ] },
  { query: 'at=775&date=2026-11-12T03:00Z', shots: [
    { name: 'entry', about: 'entry by night, the air alight', run: "o.command('return'); guide.until('r.phase >= 5 && r.heat > 330000', 50); guide.look('chase', 2.6, 0.12, 74); guide.lens(50, 0.06);" },
  ] },
  { query: 'at=775&date=2026-11-12T10:47Z', shots: [
    { name: 'final', about: 'short final to 17C before sunrise', run: "o.command('return'); guide.until('r.phase >= 7 && s.alt < 45', 5); guide.level(0.42, 92, 0.86);" },
    { name: 'home', about: 'stopped on 17C, the day beginning', run: "guide.until('r.phase === 10', 50); guide.step(100); guide.level(2.5, 80, 0.86);" },
  ] },
];
export const PLATE_NAMES = PLATES.flatMap((s) => s.shots.map((x) => x.name));

/** Take the plates (or only some) into <out>/plates. Returns the names taken. */
export async function takePlates({ pagePath, out, only = null, gpu = false, browserPath, tier = 'high', size = SIZE, quality = 90, log = console.log }) {
  const dir = join(out, 'plates');
  mkdirSync(dir, { recursive: true });
  const want = (x) => !only || only.includes(x.name), taken = [];
  const { browser, page, errors } = await launch({ gpu, browserPath });
  try {
    for (const s of PLATES) {
      if (!s.shots.some(want)) continue;
      await open(page, pagePath, `q=${tier}&res=fixed&${s.query}`, size);
      await run(page, 'guide.freeze(); guide.help(false); guide.glare(false);');
      for (const x of s.shots) {
        const t = Date.now();
        for (const step of [].concat(x.run)) { if (typeof step === 'string') await run(page, step, 600_000); else await waitSmall(page, step.wait, size); }
        if (!want(x)) continue;
        await run(page, 'guide.bare();');
        await frames(page, x.frames ?? 3);
        writeFileSync(join(dir, `${x.name}.jpg`), await picture(page, { quality }));
        log(`  ${x.name}: ${await whereabouts(page)} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
        taken.push(x.name);
      }
    }
    if (errors.length) throw new Error(`the page threw:\n  ${[...new Set(errors)].join('\n  ')}`);
  } finally { await browser.close(); }
  return taken;
}
