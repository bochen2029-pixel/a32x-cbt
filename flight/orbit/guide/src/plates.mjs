// plates.mjs: the photographs. Each is the built page itself at its best tier and at print size, 3,000 by 2,000
// pixels: where the flight is, what the Sun is doing, where the camera stands. A plate is one line here and can be
// taken again from any build: node build-guide.mjs --plates [name,name]. Nothing is retouched. MIT.
//
// Most stand behind the manual's own lens (page.mjs, level): 60 degrees across, held level, the horizon 0.91 of the
// way down the frame, so that the line on the page before and after is the horizon in the picture. The Sun is set by
// the address (?date=): nothing in the flight depends on it, and it is the only light there is.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCENE } from '../../web/src/scenes-cards.js';
import { frames, launch, open, picture, run, waitSmall, whereabouts } from './page.mjs';

export const SIZE = { width: 1500, height: 1000, deviceScaleFactor: 2, mobile: false };
const HOLD = "o.command('approach'); guide.until('s.portRange < 5'); guide.until('s.t >= 1600');";
const WALK = "const w = o.ctx.walk.v, stand = () => { w.prev = { ...w.core.o }; w.cur = { ...w.core.o }; };";

// query: the page's address; shots: name, what it is, and the lines run in the page to get there. The Ring is the open one.
const OPEN = 'world=open&at=775';
export const PLATES = [
  { query: `${OPEN}&date=2026-11-12T08:40Z`, shots: [
    { name: 'cover', about: 'sunrise under the Ring, seven kilometres off it', run: "guide.glare(false, 0); o.command('approach'); guide.until('s.portRange < 7000', 50); guide.look('chase', -0.55, 0.2, 170);" },
  ] },
  { query: `${OPEN}&date=2026-11-12T17:00Z`, shots: [
    { name: 'craft', about: 'the craft over the day side', run: "guide.look('chase', 0.9, 0.35, 40); guide.lens(41, 0.03, 0);" },
  ] },
  { query: 'at=775', shots: [
    { name: 'screen', about: 'the picture behind the screen’s own page: orbit at one in the afternoon', run: 'guide.level(0.12, 78, 0.91);' },
  ] },
  { query: 'at=775', size: { width: 390, height: 844, deviceScaleFactor: 3, mobile: false }, shots: [
    { name: 'phone', about: 'the picture behind the phone’s', run: "guide.look('chase', 0.5, 0.2, 90);" },
  ] },
  { query: 'at=36.2&date=2026-11-12T23:20Z', shots: [
    { name: 'runway', about: '17C at sunset from the height of its wheels, the nose coming up', run: "guide.look('chase', 0.5, 0.012, 60);" },
  ] },
  { query: 'at=95&date=2026-11-12T23:05Z', shots: [
    { name: 'mach1', about: 'Mach 1 from the side: the vapour, and the shock opening round it', run: "guide.until('s.mach >= 1.012', 1); guide.look('chase', 1.2, 0.05, 60);", frames: 6 },
  ] },
  { query: 'at=330&date=2026-11-12T22:55Z', shots: [
    { name: 'above', about: 'above the air, the drive lit', run: "guide.look('chase', 0.8, 0.12, 60);" },
  ] },
  { query: `${OPEN}&date=2026-11-12T14:00Z`, shots: [
    { name: 'ring', about: 'three kilometres off the hub, the land inside the rim', run: "o.command('approach'); guide.until('s.portRange < 3000', 50); guide.look('chase', 0.1, 0.1, 110);" },
  ] },
  { query: `${OPEN}&date=2026-11-12T10:13Z`, shots: [
    { name: 'hub', about: 'at the hold point, from the seat: the hub’s port dead ahead', run: `${HOLD} guide.look('cockpit');` },
  ] },
  { query: `${OPEN}&date=2026-11-12T17:00Z`, shots: [
    { name: 'docked', about: 'docked, turning with the wheel', run: "o.command('dock'); guide.until('d.phase === 5', 25); guide.step(500); guide.look('chase', 0.6, -0.25, 95); guide.lens(60);" },
  ] },
  { query: `${OPEN}&date=2026-11-12T17:00Z`, shots: [
    { name: 'deck', about: 'the final burn down between the walls onto the flight deck', run: "o.command('deck'); guide.until('k.phase >= 4', 50); guide.until('k.height < 330', 5); guide.look('chase', 0.1, 0.25, 110); guide.lens(60);" },
  ] },
  { query: 'world=open&scene=hover', shots: [
    { name: 'hover', about: 'twenty metres over pad 2, the floor climbing away behind', run: "guide.look('chase', 0.0, 0.05, 66);" },
    { name: 'seat', about: 'the same from the seat', run: "guide.look('cockpit');" },
  ] },
  { query: 'world=open&scene=deck', shots: [
    { name: 'pad', about: 'at rest on the pad, the river ahead', run: "guide.look('chase', 2.9, 0.05, 60);" },
  ] },
  { query: 'world=open&scene=approach', shots: [
    { name: 'approach', about: 'the autoland on the glide path, the gates ahead climbing with the floor', run: "guide.step(500); guide.look('chase', 0.0, 0.12, 70);", frames: 6 },
  ] },
  { query: 'scene=runway&date=2026-11-12T22:20Z', shots: [
    { name: 'stunt', about: 'the display over the field: the nose past the vertical, the craft flying on', run: "o.command('show'); guide.until('s.alpha > 92 && s.t > 50', 1); guide.look('chase', 2.2, 0.1, 55);", frames: 6 },
  ] },
  { query: 'world=open&walk=craft', shots: [
    { name: 'stepout', about: 'down the ladder, on foot on the flight deck beside the craft', run: `${WALK} stand(); w.look = { heading: 0.6, pitch: 0.25 };` },
  ] },
  { query: 'walk=floor&date=2026-11-12T17:00Z', shots: [
    { name: 'floor', about: 'on the floor, looking spinward', run: `${WALK} w.core.put(400, -33); o.core.step(3600); w.core.step(3600); stand(); w.look = { heading: 0, pitch: 0.42 };` },
  ] },
  { query: 'walk=lift&date=2026-11-12T17:00Z', shots: [
    { name: 'lift', about: 'in a lift, two kilometres over the floor', run: `${WALK} const at = (use) => w.core.controls({ fwd: 0, right: 0, heading: w.core.o.heading, pitch: 0, run: 0, jump: 0, use }); at(1); w.core.step(1); o.core.step(1); at(0); for (let i = 0; i < 400 && w.core.o.liftR < 3000; i++) { w.core.step(100); o.core.step(100); } stand(); w.look = { heading: 0.35, pitch: -0.3 };` },
  ] },
  { query: 'scene=entry', shots: [
    { name: 'entry', about: 'entry at its hottest, belly to the air', run: "guide.until('r.heat > 330000', 50); guide.look('chase', 0.9, 0.2, 60);" },
  ] },
  { query: 'scene=final&date=2026-11-12T20:42Z', shots: [
    { name: 'final', about: 'short final to 17C with the Sun going down', run: "o.command('return'); guide.until('r.phase >= 7 && s.alt < 60', 5); guide.look('chase', 0.0, 0.06, 80);" },
    { name: 'home', about: 'stopped on 17C', run: "guide.until('r.phase === 10', 50); guide.step(100); guide.look('chase', 0.5, 0.03, 60);" },
  ] },
];
// The ten windows of "places to begin" (part-cockpit.mjs): each start point as it leaves you, a small picture each.
const WINDOW = { width: 720, height: 480, deviceScaleFactor: 2, mobile: false };
const SCENES = [
  ['runway', "guide.look('chase', 2.72, 0.02, 58);"], ['aerobatics', "guide.look('chase', 0.6, 0.12, 52);"], ['edge', "guide.look('chase', 2.2, 0.1, 56);"], ['orbit', "guide.look('chase', 0.95, 0.3, 52);"], ['port', "guide.look('chase', 0.35, 0.05, 70);"],
  ['approach', "guide.look('chase', 0.1, 0.14, 62);"], ['hover', "guide.look('chase', 0.0, 0.05, 66);"], ['deck', "guide.look('chase', 0.3, 0.04, 56);"], ['entry', "guide.look('chase', 0.9, 0.2, 56);"], ['final', "guide.look('chase', 0.3, 0.12, 56);"],
];
PLATES.push(...SCENES.map(([name, run]) => ({ query: `scene=${name}&world=open`, size: WINDOW, built: `window.orbitSketch.core.m._oc_scene(${SCENE[name]}) !== 0`, shots: [{ name: `at-${name}`, about: `the start point "${name}", as it leaves you`, run }] })));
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
      await open(page, pagePath, `q=${tier}&res=fixed&${s.query}`, s.size ?? size);
      if (s.built && !(await page.evaluate(s.built, 60_000))) { log(`  ${s.shots.map((x) => x.name).join(', ')}: this build has no such place yet`); continue; }
      await run(page, 'guide.freeze(); guide.help(false); guide.glare(false);');
      for (const x of s.shots) {
        const t = Date.now();
        for (const step of [].concat(x.run)) { if (typeof step === 'string') await run(page, step, 600_000); else await waitSmall(page, step.wait, s.size ?? size); }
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
