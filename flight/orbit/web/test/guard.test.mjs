// The guard on the page: on unless it was switched off, and asked for again at every start; its words; the shape of its
// sign; and the real core flown through it: a person who only holds the nose down over Dallas is saved with it, and is not
// without it. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUTO, Core } from '../src/core.js';
import {
  GUARD_DO, GUARD_NO, GUARD_OUT, HAND, HELD, LETS_GO_S, OPEN_AT, SWITCHED, TAKES_S, followClose, guardLines, guardSays, guardStatus, handsAt, offText, runs, wanted,
} from '../src/guard-hud.js';

const here = dirname(fileURLToPath(import.meta.url));
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));

test('on for whoever says nothing; off by the address, or by what this browser was told', () => {
  assert.equal(wanted('', null), true);
  assert.equal(wanted('', 'on'), true);
  assert.equal(wanted('', 'off'), false);
  assert.equal(wanted('?guard=off', 'on'), false);
  assert.equal(wanted('?scene=2&guard=OFF', null), false);
  assert.equal(wanted('?guard=on', 'off'), true);
  assert.equal(wanted('?scene=2', 'off'), false);
  assert.match(SWITCHED.off, /ground is real/);
});

const S = { auto: AUTO.off, crashed: 0, alt: 200, prop: 9000, onGround: 0 };
const G = { on: 1, flying: 0, doing: 0, silent: 0, low: 143, keep: 3, left: 99, close: 0, load: 0, saves: 0, since: 9, hopeless: 0 };

test('the readouts say on, off or flying; nothing under a crew, nor where there is no ground to fly into', () => {
  assert.match(guardLines(G, S)[0], /^GUARD on .*143 m/);
  assert.deepEqual(guardLines({ ...G, on: 0 }, S), ['GUARD off: the ground is real']);
  assert.match(guardLines({ ...G, flying: 1, doing: GUARD_DO.pull, load: 7.24 }, S)[0], /^GUARD FLIES: pulling out  7\.2 g$/);
  assert.deepEqual(guardLines(G, { ...S, auto: AUTO.crew }), []);
  assert.deepEqual(guardLines({ ...G, on: 0 }, { ...S, auto: AUTO.crew }), []);
  assert.deepEqual(guardLines({ ...G, silent: GUARD_NO.high }, { ...S, alt: 2e5 }), []);
  assert.deepEqual(guardLines({ ...G, on: 0 }, { ...S, alt: 2e5 }), []);
  assert.deepEqual(guardLines({ ...G, silent: GUARD_NO.ground }, S), ['GUARD on']);
  for (const l of [guardLines(G, S, true), guardLines({ ...G, on: 0 }, S, true), guardLines({ ...G, flying: 1, doing: 2, load: 9 }, S, true)]) assert.ok(l[0].length <= 20, l[0]);
});

test('the status line is the guard\'s only while it has the craft, and says when it cannot be sure', () => {
  assert.equal(guardStatus(G, S), null);
  assert.equal(guardStatus({ ...G, flying: 1, doing: 2 }, { ...S, crashed: 1 }), null);
  assert.match(guardStatus({ ...G, flying: 1, doing: 2 }, { ...S, auto: AUTO.crew }).hint, /the crew has it as soon as/);   // called in a dive, it waits
  for (const doing of Object.values(GUARD_DO).slice(1)) {
    const st = guardStatus({ ...G, flying: 1, doing }, S);
    assert.match(st.line, /^GUARD · [A-Z: ]+$/);
    assert.match(st.hint, /Shift-G: off/);
  }
  assert.match(guardStatus({ ...G, flying: 1, doing: 2 }, S, true).hint, / GUARD: off$/);
  assert.match(guardStatus({ ...G, flying: 1, doing: 2, hopeless: 1 }, S).line, /TOO LOW TO BE SURE/);
  assert.match(guardStatus({ ...G, flying: 1, doing: 6 }, { ...S, prop: 0 }).hint, /cannot save everything/);
  // near the Ring: what it does, and what it keeps the craft off
  const R = { ...S, alt: 5e5, ringRange: 5000 };
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.hover, off: 7 }, R).line, /^GUARD · STOPPING IT TO A HOVER · OFF THE RING'S FLOOR$/);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.away, off: 4 }, R).line, /GOING ROUND · OFF A SPOKE$/);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.brake, off: 0 }, R).line, /^GUARD · STOPPING IT SHORT$/);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.brake, hopeless: 1 }, R).line, /TOO NEAR TO BE SURE/);
  assert.deepEqual(guardLines({ ...G, on: 0 }, R), ['GUARD off: the Ring is real']);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.pull, off: 12 }, { ...S }).line, /OFF A TOWER$/);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.pull, off: 12 }, { ...S }).hint, /clear of the tower/);
  for (let off = 0; off < 14; off++) assert.equal(offText(off) !== '', off > 0, `hit ${off} has a name`);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.pull, off: 13 }, { ...S }).line, /OFF A HILL$/);
  assert.match(guardStatus({ ...G, flying: 1, doing: GUARD_DO.pull, off: 13 }, { ...S }, false, true).line, /OFF THE WAVE$/);
});

test('it speaks the first time it takes the craft in a flight, and when the tank is empty; not every time', () => {
  const taken = { ...G, flying: 1, doing: 1, saves: 1 };
  assert.match(guardSays({ flying: 0, prop: 1 }, taken, S), /straight back/);
  assert.equal(guardSays({ flying: 1, prop: 1 }, taken, S), '');
  assert.equal(guardSays({ flying: 0, prop: 1 }, { ...taken, saves: 2 }, S), '');
  assert.match(guardSays({ flying: 0, prop: 1 }, G, { ...S, prop: 0 }), /cannot save everything/);
  assert.equal(guardSays({ flying: 0, prop: 0 }, G, { ...S, prop: 0 }), '');
  assert.equal(guardSays({ flying: 0, prop: 1 }, { ...G, on: 0 }, { ...S, prop: 0 }), '');
});

test('the hands close evenly on the ground\'s side, meet when it takes the craft, hold it open upward, and let go', () => {
  const up = -Math.PI / 2, down = Math.PI / 2, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  let last = Infinity;
  for (let c = 0; c <= 1.0001; c += 0.1) {
    const { arcs: [right, left] } = handsAt(up, c), gap = right[0] - left[1];
    near(right[0] - down, down - left[1]);          // the same on either side of straight down
    near(right[1] - right[0], HAND);
    if (c > 0.05) near(last - gap, 2 * OPEN_AT * 0.1);   // by as much each time: the eye can judge when they will meet
    last = gap;
  }
  near(last, 0);
  assert.equal(handsAt(up, 0).seen, 0);
  assert.equal(handsAt(up, 0.3).seen, 1);
  const held = handsAt(up, 1, TAKES_S * 2);
  near(held.arcs[0][0], down); near(held.arcs[0][1], down + HELD); near(held.arcs[1][0], down - HELD);
  assert.equal(held.seen, 1);
  // open to where it takes the craft, whichever way that is on the screen
  for (const way of [0, 1, 2.5, -2]) { const h = handsAt(way, 1, 1).arcs; near((h[0][1] + h[1][0]) / 2, way + Math.PI); }
  // and it lets go from there without a jump, to nothing
  near(handsAt(up, 0, -1, 0).arcs[0][1], down + HELD);
  assert.ok(handsAt(up, 0, -1, LETS_GO_S * 0.99).seen < 0.02);
  assert.equal(handsAt(up, 0, -1, LETS_GO_S + 1).seen, 0);
});

test('a jump of the readout is followed, not copied; the arrowheads run, or stand still for those who ask', () => {
  let shown = 0;
  for (let i = 0; i < 3; i++) shown = followClose(shown, 1, 1 / 60);
  assert.ok(shown > 0.2 && shown < 0.4, `${shown}`);
  for (let i = 0; i < 30; i++) shown = followClose(shown, 1, 1 / 60);
  assert.equal(shown, 1);
  assert.equal(followClose(0.5, 0.5, 0.1), 0.5);
  assert.notDeepEqual(runs(3, 0.1), runs(3, 0.2));
  assert.deepEqual(runs(3, 0.1, true), runs(3, 0.2, true));
  for (const v of runs(3, 0.37)) assert.ok(v >= 0.3 && v <= 1);
});

test('the core, as the page flies it: the nose held down over Dallas is a crash without the guard and a save with it', { skip: !existsSync(built) && `no module at ${built}: build it first` }, async () => {
  const module = await createRequire(import.meta.url)(built)();
  const flown = {};
  for (const on of [0, 1]) {
    const core = new Core(module);
    core.reset();
    const guard = core.addBlock('guard', '_oc_guard_out', '_oc_guard_out_len', GUARD_OUT);
    assert.equal(guard.on, 0, 'a flight starts with it off');
    core.step(60 * 50);                              // the crew takes it up
    core.m._oc_guard(on);
    core.auto(AUTO.off);
    const hands = { pitch: -1, roll: 0, yaw: 0, throttle: 0.6, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 };
    let closed = 0, least = Infinity, flew = 0, words = 0;
    for (let i = 0; i < 90 * 5 && !(core.s.crashed > 0); i++) {
      core.controls(hands);
      core.step(10);
      if (guard.flying > 0.5) { flew++; if (guardStatus(guard, core.s)) words++; } else if (guard.close > 0) closed++;
      least = Math.min(least, core.s.alt);
    }
    flown[on] = { crashed: core.s.crashed, saves: guard.saves, closed, flew, words, least };
  }
  assert.equal(flown[0].crashed, 1);
  assert.equal(flown[1].crashed, 0);
  assert.ok(flown[1].saves >= 3, `${flown[1].saves} saves`);
  assert.ok(flown[1].closed > 5, 'the hands were never seen closing');
  assert.ok(flown[1].flew > 3 && flown[1].words === flown[1].flew);
  assert.ok(flown[1].least > 4, `${flown[1].least} m`);
});
