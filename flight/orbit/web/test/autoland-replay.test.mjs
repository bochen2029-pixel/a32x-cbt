// The landing seen again, on the core's own flight of it from the fix: read back at any moment, the tape has the craft where it
// was over the turning floor and turned as it was, and what jumps jumps once; the film has a camera on for every moment of it
// and none under the floor or in the craft; each has the craft in its picture; and a flight with no touch, or taken up near the
// pad, is cut as far as it goes. Skipped without the core's module, and where the core has no such start point. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTOLAND_OUT } from '../src/autoland-hud.js';
import { overPad, pathHeight, ringFrame, waysAt } from '../src/autoland-math.js';
import { AFTER_S, EVERY_S, Tape, bridgeEye, bridgeOut, craftIn, cutFilm, filmAt, inPicture, lensOn } from '../src/autoland-replay.js';
import { AUTO, Core, DT, RING } from '../src/core.js';
import { DECK_OUT } from '../src/deck-hud.js';
import { DOCK_OUT } from '../src/dock-hud.js';
import { add, bodyAxes, dot, length, scale, sub } from '../src/frames.js';
import { RING_AIR_OUT } from '../src/ring-air.js';
import { SCENE } from '../src/scenes-cards.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const why = !existsSync(built) && `no module at ${built}: build it first`, R2D = 180 / Math.PI;
const seen = (s) => { const F = ringFrame(s); return craftIn(F, [s.siteE, s.siteN, s.siteU], bodyAxes([s.qw, s.qx, s.qy, s.qz])); };

// The core at the autoland's fix, flown to a few seconds after the touch: the tape a page at `fps` frames a second keeps of it,
// and the flight itself at every step.
async function flown({ fps = 60, from = null, stop = Infinity } = {}) {
  const core = new Core(await createRequire(import.meta.url)(built)());
  core.reset();
  core.addBlock('ringAir', '_oc_ring_air_out', '_oc_ring_air_out_len', RING_AIR_OUT);
  core.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
  core.addBlock('deck', '_oc_deck_out', '_oc_deck_out_len', DECK_OUT);
  core.addBlock('dock', '_oc_dock_out', '_oc_dock_out_len', DOCK_OUT);
  if (core.m._oc_scene(SCENE.approach) !== 1) return null;
  let s = core.read(), owed = 0, down = 0;
  const tape = new Tape(), truth = [];
  while (down < AFTER_S && s.crashed === 0 && truth.length < 20000 && truth.length * DT < stop) {
    s = core.step(1);
    owed += DT;
    truth.push({ t: s.t, craft: seen(s), phase: core.autoland.phase, toGo: core.autoland.toGo, height: core.autoland.height, onDeck: core.deck.onDeck, tdT: core.deck.tdT, q: [s.qw, s.qx, s.qy, s.qz] });
    if (owed >= 1 / fps - 1e-9 && (from === null || core.autoland.toGo < from)) { owed = 0; tape.take(core); }
    if (core.deck.onDeck > 0.5) down += DT;
  }
  return { core, tape, truth };
}

test('read back at any moment, the tape has the craft where it was, turned as it was, and what jumps jumps once', { skip: why }, async (t) => {
  const f = await flown();
  if (!f) { t.skip('the core has no start point at the fix'); return; }
  const { core, tape, truth } = f, at = { place: 0, turn: 0 }, late = new Map();
  assert.ok(tape.length > 80, `${tape.length} s of it`);
  for (const w of truth.filter((q) => q.t >= tape.from && q.t <= tape.to)) {
    tape.put(w.t, core);
    const c = seen(core.s);
    at.place = Math.max(at.place, length(sub(c.place, w.craft.place)));
    at.turn = Math.max(at.turn, Math.acos(Math.min(1, dot(c.fwd, w.craft.fwd))) * R2D, Math.acos(Math.min(1, dot(c.up, w.craft.up))) * R2D);
    assert.ok(Number.isInteger(core.autoland.phase) && [0, 1].includes(core.deck.onDeck), `${w.t}: a phase is one or another, not between`);
    if (core.autoland.phase !== w.phase) late.set(w.phase, (late.get(w.phase) || 0) + DT);
    assert.ok(Math.abs(Math.hypot(core.s.qw, core.s.qx, core.s.qy, core.s.qz) - 1) < 1e-12);
  }
  t.diagnostic(`over ${tape.length.toFixed(0)} s in ${tape.rows.length} rows: the craft's place within ${(at.place * 100).toFixed(1)} cm of the flight's, its attitude within ${at.turn.toFixed(2)} degrees`);
  assert.ok(at.place < 0.01, `${at.place} m`);
  assert.ok(at.turn < 0.3, `${at.turn} degrees`);
  for (const [phase, s] of late) assert.ok(s <= EVERY_S + 2 * DT, `phase ${phase} ${s.toFixed(2)} s late`);
});

test('a slow page\'s tape is as true: with rows an eighth and half a second apart the craft is within a hand of where it was', { skip: why }, async (t) => {
  for (const [fps, near, turn] of [[8, 0.03, 0.4], [2, 0.15, 1.5]]) {
    const f = await flown({ fps });
    if (!f) { t.skip('the core has no start point at the fix'); return; }
    let most = 0, off = 0;
    for (const w of f.truth.filter((q) => q.t >= f.tape.from && q.t <= f.tape.to)) {
      f.tape.put(w.t, f.core);
      const c = seen(f.core.s);
      most = Math.max(most, length(sub(c.place, w.craft.place)));
      off = Math.max(off, Math.acos(Math.min(1, dot(c.fwd, w.craft.fwd))) * R2D);
    }
    t.diagnostic(`${fps} rows a second: within ${(most * 100).toFixed(1)} cm and ${off.toFixed(2)} degrees`);
    assert.ok(most < near && off < turn, `${fps} rows a second: ${most} m, ${off} degrees`);
  }
});

test('the film: a camera on for every moment from the fix to after the touch, above the floor, clear of the bridge, the craft in its picture', { skip: why }, async (t) => {
  const f = await flown();
  if (!f) { t.skip('the core has no start point at the fix'); return; }
  const { core, tape } = f, film = cutFilm(tape), W = 1280, H = 720;
  assert.deepEqual(film.shots.map((s) => s.name), ['FROM THE BRIDGE', 'FROM THE WING', 'AT A GATE', 'FROM THE PAD', 'THE TOUCH']);
  film.shots.forEach((s, i) => { if (i) assert.equal(s.from, film.shots[i - 1].to, 'one takes over where the last left off'); });
  assert.ok(film.shots.at(-1).to >= tape.touch + 2 && tape.touch > film.shots.at(-1).from + 2, 'the touch is in the last');
  assert.ok(film.length > 45 && film.length < 100, `${film.length} s of it`);
  let was = null, cut = -1;
  const out = [];
  for (let clock = 0; clock < film.length; clock += 1 / 30) {
    const now = filmAt(film, clock);
    tape.put(now.t, core);
    const craft = seen(core.s), e = now.shot.eye(craft, film.pad), h = RING.floor - Math.hypot(e.eye[0], e.eye[2]);
    if (was !== null) assert.ok(now.t > was && now.t - was < 2.6 / 30 + 1e-6, `at ${clock.toFixed(2)} s, ${now.shot.name}: the flight goes on, ${(now.t - was).toFixed(3)} s in a frame, across a cut as within a shot`);
    was = now.t;
    assert.ok(h > 1, `${now.shot.name}: the eye ${h.toFixed(2)} m over the floor`);
    assert.ok(Math.abs(e.eye[1]) < RING.width / 2 - 20, 'and between the walls');
    assert.ok(length(sub(e.eye, craft.place)) > 11, `${now.shot.name}: ${length(sub(e.eye, craft.place)).toFixed(1)} m from the craft's middle`);
    const p = inPicture(e, craft.place, W, H), inside = p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H, gone = now.shot.name === 'AT A GATE' && now.shot.to - now.t < 1.6;   // past the eye, and out of the picture
    if (now.shot.name === 'AT A GATE' && !gone) { const g = inPicture(e, overPad(film.pad, 1035, pathHeight(1035)), W, H); assert.ok(g && g[0] > 100 && g[0] < W - 100 && g[1] > 60 && g[1] < H - 60, `the gate in the picture with it: ${g && g.map(Math.round)}`); }
    if (!inside && !gone) out.push(`${now.shot.name} ${(now.shot.to - now.t).toFixed(1)} s before its end: ${p && p.map(Math.round)}`);
    if (now.i !== cut) cut = now.i;
    // on a phone held upright too, and at the touch the whole of it, nose to tail
    const tall = { ...e, fov: lensOn(e.fov, 390 / 664) }, q = inPicture(tall, craft.place, 390, 664);
    if (!gone) assert.ok(q && q[0] > 0 && q[0] < 390 && q[1] > 0 && q[1] < 664, `${now.shot.name} on a phone: the craft at ${q && q.map(Math.round)}`);
    if (now.shot.name === 'THE TOUCH') for (const end of [-13, 14]) { const x = inPicture(tall, add(craft.place, scale(craft.fwd, end)), 390, 664); assert.ok(x && x[0] > 0 && x[0] < 390, `the touch on a phone: ${end} m along it at ${x && x.map(Math.round)}`); }
  }
  assert.deepEqual(out.slice(0, 5), [], `${out.length} looks without the craft`);
  assert.equal(filmAt(film, film.length + 0.01), null, 'and then it is over');
  t.diagnostic(film.shots.map((s) => `${s.name.toLowerCase()} ${((s.to - s.from) / s.rate).toFixed(0)} s`).join(', '));
});

test('the bridge is the next spoke\'s, and the eye hangs under it', () => {
  for (const pad of [0, 1, 2]) {
    const out = bridgeOut(pad), e = bridgeEye({ place: [0, 0, 4800] }, pad), v = waysAt(e.eye);
    assert.ok(Math.abs(out - (2618 + (1 - pad) * RING.deck.padSpacing)) < 1, `pad ${pad}: ${out} m, thirty degrees of floor from the middle pad`);
    assert.ok(RING.floor - Math.hypot(e.eye[0], e.eye[2]) < RING.floor - RING.yoke.r1, 'below its underside');
    assert.ok(Math.abs(Math.hypot(...e.up) - 1) < 1e-12 && dot(e.up, v.up) > 0.999);
  }
});

test('no film without a touch, and a short one where the approach was taken up near the pad', { skip: why }, async (t) => {
  const f = await flown({ stop: 40 });
  if (!f) { t.skip('the core has no start point at the fix'); return; }
  assert.equal(cutFilm(f.tape), null);
  assert.equal(cutFilm(new Tape()), null, 'nor of nothing');
  const near = await flown({ from: 700 }), film = cutFilm(near.tape);
  assert.deepEqual(film.shots.map((s) => s.name), ['FROM THE PAD', 'THE TOUCH']);
  assert.ok(film.shots[0].from >= near.tape.from);
  // a flight begun again: the tape is the new one's
  near.core.m._oc_scene(SCENE.approach);
  near.core.read();
  near.tape.take(near.core);
  assert.equal(near.tape.rows.length, 1);
  assert.equal(near.core.s.auto, AUTO.autoland);
});
