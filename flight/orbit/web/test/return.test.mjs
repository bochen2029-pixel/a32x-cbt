// The flight home on the page (return-view.js): its readouts are the header's, its lines say what the
// crew is doing, and the core's block reads through the page's Core. return-view.js draws with three.js,
// which this test takes from flight/web's packages (npm ci there first). MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire, register } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AUTO, Core, PH } from '../src/core.js';

const here = dirname(fileURLToPath(import.meta.url));
const header = readFileSync(join(here, '..', '..', 'core', 'orbit_return.h'), 'utf8');
const threePath = join(here, '..', '..', '..', 'web', 'node_modules', 'three', 'build', 'three.module.js');
const built = resolve(process.env.ORBIT_CORE || join(here, '..', '..', 'build-wasm', 'orbit_core.js'));
const noThree = !existsSync(threePath) && `three.js is not at ${threePath}: npm ci in flight/web`;

// 'three', as the page's build resolves it
let view = {};
if (!noThree) {
  const url = pathToFileURL(threePath).href;
  register(`data:text/javascript,export async function resolve(s, c, next) { return s === 'three' ? { url: ${JSON.stringify(url)}, shortCircuit: true } : next(s, c); }`);
  view = await import('../src/return-view.js');
}

// orbit_return.h's names, in its order, the way core.test.mjs reads orbit_core.h's
function enumNames(first, last, prefix) {
  const body = header.slice(header.indexOf(first), header.indexOf(last)).replace(/\/\*[\s\S]*?\*\//g, '');
  return [...body.matchAll(/\b(OC_[A-Z_]+)\b/g)].map((m) => m[1]).filter((n, i, a) => a.indexOf(n) === i && n.startsWith(prefix));
}
const camel = (n, prefix) => n.slice(prefix.length).replace(/_DEG$/, '').toLowerCase().replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const define = (name) => Number(header.match(new RegExp(`#define ${name}\\s+([0-9.]+)`))[1]);

test('the readouts are the header\'s, in its order', { skip: noThree }, () => {
  const names = enumNames('OC_RET_PHASE = 0', 'OC_RET_COUNT', 'OC_RET_');
  assert.deepEqual(names.map((n) => camel(n, 'OC_RET_')), view.RET_OUT);
});

test('the phases, the events and the limits are the header\'s', { skip: noThree }, () => {
  const phases = enumNames('OC_RET_PH_NONE = 0', 'OC_RET_PH_STOPPED = 10', 'OC_RET_PH_').concat('OC_RET_PH_STOPPED');
  assert.deepEqual(phases.map((n) => camel(n, 'OC_RET_PH_')), Object.keys(view.RET_PH));
  assert.deepEqual(Object.values(view.RET_PH), phases.map((_, i) => i));
  const events = enumNames('OC_RET_EV_NONE = 0', 'OC_RET_EV_LOWER = 7', 'OC_RET_EV_').concat('OC_RET_EV_LOWER');
  assert.deepEqual(events.map((n) => camel(n, 'OC_RET_EV_')), Object.keys(view.RET_EV));
  assert.deepEqual(view.LIMITS, { heat: define('OC_RET_HEAT_LIMIT'), load: define('OC_RET_LOAD_LIMIT'), qbar: define('OC_RET_QBAR_LIMIT') });
  assert.equal(view.NEAR_RING, define('OC_RET_NEAR_RING_M'));
  const refusals = enumNames('OC_RET_NO_NONE = 0', 'OC_RET_NO_RIDING = 2', 'OC_RET_NO_').concat('OC_RET_NO_RIDING');
  assert.deepEqual(refusals.map((n) => camel(n, 'OC_RET_NO_')), Object.keys(view.RET_NO));
  assert.deepEqual(Object.values(view.RET_NO), refusals.map((_, i) => i));
});

test('waits read as a clock does, and the runway lies left or right', { skip: noThree }, () => {
  assert.equal(view.fmtWait(42.4), '42 s');
  assert.equal(view.fmtWait(754), '12:34');
  assert.equal(view.fmtWait(66200), '18 h 23 min');
  assert.equal(view.fmtWait(-1), '—');
  assert.equal(view.fmtSide(412000), '412.0 km left');
  assert.equal(view.fmtSide(-1500), '1.50 km right');
  assert.equal(view.fmtSide(10), 'dead ahead');
});

test('the flight home starts in orbit or on the way down, not on the runway or the climb', { skip: noThree }, () => {
  const s = { crashed: 0, peri: 500000, onGround: 0, vs: 0, alt: 500000 };
  const none = { phase: 0, stopped: 0 };
  assert.equal(view.canReturn(s, none).ok, true);
  assert.equal(view.canReturn({ ...s, peri: -6e6, onGround: 1, alt: 0 }, none).ok, false);
  assert.equal(view.canReturn({ ...s, peri: -3e6, vs: 900, alt: 40000 }, none).ok, false);
  assert.equal(view.canReturn({ ...s, peri: 60000, vs: -150, alt: 110000 }, none).ok, true);
  assert.equal(view.canReturn({ ...s, peri: -6e6, vs: -20, alt: 5000 }, { phase: view.RET_PH.terminal, stopped: 0 }).ok, true);
  assert.equal(view.canReturn({ ...s, crashed: 1 }, none).ok, false);
});

test('not on the deck, nor riding with it past the Ring, as the core refuses it; clear of the Ring, or slow by it, yes', { skip: noThree }, () => {
  // parked on a pad its own orbit's lowest point swings over 150 km for two thirds of the Ring's turn
  const parked = { crashed: 0, peri: 300000, onGround: 0, vs: 0, alt: 500000, ringRange: 4997, vrelE: 150, vrelN: -160, vrelU: 3 };
  const none = { phase: 0, stopped: 0 };
  assert.equal(view.canReturn(parked, none, { onDeck: 1 }).ok, false);
  assert.match(view.canReturn(parked, none, { onDeck: 1 }).why, /deck/);
  assert.equal(view.canReturn(parked, none, { onDeck: 0 }).ok, false, 'hovering with the deck, 219 m/s past the Ring');
  assert.equal(view.canReturn(parked, none).ok, false, 'riding, with no deck readouts');
  assert.equal(view.canReturn({ ...parked, ringRange: 9500 }, none, { onDeck: 0 }).ok, true, 'flung clear of the Ring');
  assert.equal(view.canReturn({ ...parked, ringRange: 650, vrelE: 0.7, vrelN: 0, vrelU: 0 }, none, { onDeck: 0 }).ok, true, 'held off the hub');
});

test('skipping ahead stops before the burn, or when there is nothing to wait for', { skip: noThree }, () => {
  const { RET_PH: P, RET_EV: E } = view;
  assert.equal(view.skipDone({ phase: P.wait, event: E.burn, tEvent: 5000 }, AUTO.return, AUTO), null);
  assert.equal(view.skipDone({ phase: P.depart, event: E.clear, tEvent: 300 }, AUTO.return, AUTO), null);
  assert.equal(view.skipDone({ phase: P.wait, event: E.burn, tEvent: 30 }, AUTO.return, AUTO), 'the burn is near');
  assert.equal(view.skipDone({ phase: P.wait, event: E.none, tEvent: -1 }, AUTO.return, AUTO), 'no pass in reach');
  assert.equal(view.skipDone({ phase: P.wait, event: E.lower, tEvent: 5000 }, AUTO.return, AUTO), null, 'skipping on to the burn that rounds the orbit off');
  assert.equal(view.skipDone({ phase: P.wait, event: E.lower, tEvent: 30 }, AUTO.return, AUTO), 'the burn is near');
  assert.equal(view.skipDone({ phase: P.burn, event: E.burnEnd, tEvent: 10 }, AUTO.return, AUTO), 'past the wait');
  assert.equal(view.skipDone({ phase: P.wait, event: E.burn, tEvent: 5000 }, AUTO.off, AUTO), 'handed back');
});

const flight = (phase, more = {}) => ({
  phase, event: 0, tEvent: -1, range: 1234000, cross: 412000, togo: 1240000, bankCmd: -55, alphaCmd: 40, miss: 1200, reversals: 3, dv: 127.1,
  passes: 0, heat: 387000, heatPeak: 387000, heatLoad: 4.44e8, temp: 1683, glow: 0.9, load: 1.63, loadPeak: 1.68, qbarPeak: 9000, over: 0,
  glideDev: 12, touched: 0, tdSink: 0, tdAlong: 0, tdOff: 0, tdSpeed: 0, tdPitch: 0, tdT: 0, stopped: 0, stopAlong: 0, stopOff: 0, propUsed: 1120, ...more,
});
const air = { mach: 24.4, alt: 70000, tas: 7000 };

test('the status line says what the crew is doing, phase by phase', { skip: noThree }, () => {
  const { RET_PH: P, RET_EV: E } = view;
  assert.equal(view.returnStatus(flight(P.wait, { event: E.burn, tEvent: 3725 }), air).line, 'HOME · WAITING · the burn in 1 h 02 min');
  assert.match(view.returnStatus(flight(P.wait, { event: E.burn, tEvent: 3725 }), air).hint, /^R again: skip ahead/);
  assert.match(view.returnStatus(flight(P.wait, { event: E.burn, tEvent: 3725 }), air, { touch: true }).hint, /^RETURN again/);
  assert.equal(view.returnStatus(flight(P.wait, { event: E.burn, tEvent: 3725 }), air, { skipping: true }).line, 'HOME · SKIPPING · the burn in 1 h 02 min');
  assert.equal(view.returnStatus(flight(P.wait), air).line, 'HOME · NO PASS WITHIN REACH YET');
  assert.equal(view.returnStatus(flight(P.wait, { event: E.lower, tEvent: 9049 }), air).line, 'HOME · ROUNDING OFF FIRST · in 2 h 30 min');
  assert.equal(view.returnStatus(flight(P.burn), air).line, 'HOME · DE-ORBIT BURN · 127 m/s');
  assert.equal(view.returnStatus(flight(P.coast, { tEvent: 1980 }), air).line, 'HOME · FALLING TO THE AIR · entry in 33:00');
  assert.equal(view.returnStatus(flight(P.entry), air).line, 'HOME · ENTRY · Mach 24 · 1240 km to go');
  assert.equal(view.returnStatus(flight(P.approach, { togo: 9500 }), air).line, 'HOME · APPROACH · 17C in 9.50 km');
  assert.equal(view.returnStatus(flight(P.stopped, { stopAlong: 2121 }), air).line, 'HOME · STOPPED ON 17C · 2.12 km down');
  // a landing by hand is told how it went, once down; one in the fields beside is not a landing on 17C
  const by = (x) => view.touchText(flight(P.none, { touched: 1, tdT: 9430, tdAlong: 246, tdOff: 8.7, tdSink: 5.31, ...x }));
  assert.equal(by({}), 'Down, and hard: 5.3 m/s, 246 m past the threshold, 9 m right of the line');
  assert.equal(by({ tdSink: 0.8, tdOff: -0.4 }), 'Down, and softly: 0.8 m/s, 246 m past the threshold, on the line');
  assert.match(by({ tdSink: 2.2 }), /^Down, firmly/);
  assert.equal(by({ tdOff: 210 }) + by({ tdAlong: 5200 }) + by({ touched: 0 }), '');
  // home is not the end of it: what there is to do next, not only the start again
  assert.equal(view.returnStatus(flight(P.stopped, { stopAlong: 2121 }), air).hint, '[: see it again · \\: start somewhere else · Backspace: start again');
  assert.equal(view.returnStatus(flight(P.stopped, { stopAlong: 2121 }), air, { touch: true }).hint, 'REPLAY: see it again · START AT: somewhere else');
  assert.equal(view.returnStatus(flight(P.entry), air).hint, 'Space: take the controls · .: faster', 'the entry takes 48 minutes');
  assert.equal(view.returnStatus(flight(P.none), air), null);
  // short enough for a phone's status line, every phase, its longest numbers: a day's wait, a coast of
  // most of an orbit, half the world to go
  const longest = { [P.depart]: 3000, [P.wait]: 86000, [P.coast]: 3500 };
  for (let ph = 1; ph <= 10; ph++) {
    for (const ev of [E.none, E.burn, E.lower]) {
      const st = view.returnStatus(flight(ph, { event: ev, tEvent: longest[ph] ?? 600, togo: 14614000, stopAlong: 4085 }), { mach: 26, tas: 120, alt: 30000, ringRange: 11990, ringRate: 19.6 }, { skipping: ph === 2 });
      assert.ok(st.line.length <= 46, `a phone's status line: ${st.line}`);
    }
  }
});

test('backing away from the Ring, the line says how far and how fast, not the core\'s first guess at when', { skip: noThree }, () => {
  const { RET_PH: P, RET_EV: E } = view;
  // OC_RET_T_EVENT at the start of the departure: the way to go over the speed so far, at least 1 m/s, so 3 h
  // 13 min for minutes' backing away (2026-11-21's play-test); the range and its rate are the core's own
  const leaving = view.returnStatus(flight(P.depart, { event: E.clear, tEvent: 11631 }), { ringRange: 368, ringRate: 0.2 });
  assert.equal(leaving.line, 'HOME · LEAVING THE RING · 368 m out');
  assert.equal(view.returnStatus(flight(P.depart, { event: E.clear, tEvent: 400 }), { ringRange: 4210, ringRate: 19.6 }).line, 'HOME · LEAVING THE RING · 4.21 km out, 20 m/s');
  // within a minute of the burn there is nothing left to skip: R again is not offered
  const soon = view.returnStatus(flight(P.wait, { event: E.burn, tEvent: 58 }), air);
  assert.equal(soon.line, 'HOME · WAITING · the burn in 58 s');
  assert.equal(soon.hint, 'Space: take the controls');
});

test('riding with the deck is the flight home\'s 9 km, as the page\'s TO ORBIT judges it (dock-hud.js)', { skip: noThree }, async () => {
  const { RIDING_M } = await import('../src/dock-hud.js');
  assert.equal(RIDING_M, view.NEAR_RING);
  assert.equal(view.NEAR_RING, define('OC_RET_NEAR_RING_M'));
});

test('Space on the way home hands back to the crew flying home; the crew to orbit climbed away from final', { skip: noThree }, () => {
  const said = [];
  const core = { s: { auto: AUTO.off, t: 80700, alt: 445, onGround: 0 }, dock: { docked: 0 }, read() { return this.s; }, auto(m) { this.s.auto = m; } };
  const ctx = { core, AUTO, say: (t) => said.push(t) };
  const ret = view.ret;
  Object.assign(ret, { r: { phase: 0 }, homeward: true, skipping: false });
  assert.equal(ret.command('crew', ctx), true);
  assert.equal(core.s.auto, AUTO.return);
  assert.equal(said.at(-1), 'The crew has it: home to KDFW 17C from here');
  // not on the way home: CREW is the page's own (the crew to orbit)
  core.s.auto = AUTO.off;
  ret.homeward = false;
  assert.equal(ret.command('crew', ctx), false);
  // refused by the core (the deck, riding with the Ring): CREW goes on as before
  const stubborn = { ...core, s: { ...core.s, auto: AUTO.off }, auto() {} };
  ret.homeward = true;
  assert.equal(ret.command('crew', { ...ctx, core: stubborn }), false);
  // docked again on the way home: not handed over docked (RETURN lets go of the port first, CREW is docking's)
  const moored = { ...core, s: { ...core.s, auto: AUTO.off }, dock: { docked: 1 } };
  assert.equal(ret.command('crew', { ...ctx, core: moored }), false);
  assert.equal(moored.s.auto, AUTO.off);
});

test('the controls handed back on the way home go to the crew flying home, as the flight director keeps it', { skip: noThree }, () => {
  const { RET_PH: P } = view;
  const A = { off: 0, crew: 1, return: 3, dock: 4 };
  let h = { home: false, phase: P.none };
  const step = (o) => { h = view.homewardNext(h.home, { onGround: 0, alt: 500, lastT: 1, t: 2, ...o, lastPhase: h.phase }, A); return h.home; };
  assert.equal(step({ auto: A.crew }), false);
  assert.equal(step({ auto: A.return, phase: P.approach }), true);   // the crew flies home
  assert.equal(step({ auto: A.off, phase: P.none }), true);          // the pilot takes it on final: still on the way home
  assert.equal(step({ auto: A.off, phase: P.none }), true);
  assert.equal(step({ auto: A.crew }), false);                        // the crew to orbit flies instead
  assert.equal(step({ auto: A.return, phase: P.rollout, onGround: 1, alt: 3 }), true);
  assert.equal(step({ auto: A.off, onGround: 1, alt: 3 }), true);     // taken on the rollout, still home
  assert.equal(step({ auto: A.off, onGround: 0, alt: 40 }), false);   // flown off the runway again: the flight home is over
  assert.equal(step({ auto: A.return, phase: P.entry }), true);
  assert.equal(step({ auto: A.off, t: 0, lastT: 900 }), false);       // started again
});

test('the readouts: where the runway is, the heat and the load, the guidance, the landing', { skip: noThree }, () => {
  const { RET_PH: P } = view;
  const entry = view.returnHud(flight(P.entry), air);
  assert.match(entry[0], /^HOME .*1234 km to KDFW 17C .*runway 412.0 km left/);
  assert.match(entry[1], /^HEAT 387 kW\/m² \(peak 387 kW\/m²\) .*444 MJ\/m² .*skin 1683 K .*LOAD 1\.63 g \(peak 1\.68\)/);
  assert.match(entry[2], /^GUIDE bank L 55° .*α 40° .*3 reversals .*gate \+1\.20 km/);
  const short = view.returnHud(flight(P.none, { touched: 1, tdAlong: -3973, tdOff: -647.3, tdSink: 1.17 }), air);
  assert.ok(short.some((l) => /^DOWN 3\.97 km short of the runway, 647\.3 m left of the line/.test(l)), short.join('\n'));
  const landed = view.returnHud(flight(P.stopped, { touched: 1, tdAlong: 432, tdOff: -0.07, tdSink: 0.74, stopped: 1, stopAlong: 2121 }), air);
  assert.match(landed.at(-1), /^DOWN 432 m past the threshold, 0\.1 m left of the line, sinking 0\.74 m\/s\s+stopped at 2\.12 km/);
  assert.deepEqual(view.returnHud(flight(P.none, { heatPeak: 0, loadPeak: 0 }), air), []);
  const windy = view.returnHud(flight(P.approach, { windE: 12, windN: 0 }), air);   // blowing toward the east: from the west
  assert.ok(windy.some((l) => /^WIND 270° 12 m\/s/.test(l)), windy.join(' | '));
  const phone = [flight(P.entry), flight(P.approach), flight(P.stopped, { touched: 1, tdAlong: 432, tdOff: -0.07, tdSink: 0.74, stopped: 1, stopAlong: 2121 })];
  for (const r of phone) for (const line of view.returnHud(r, air, true)) assert.ok(line.length <= 30, `a phone's line: ${line}`);
});


test('the core\'s block reads through the page, and RETURN\'s plan shows in it', { skip: noThree || (!existsSync(built) && `no module at ${built}: build it first`) }, async () => {
  const core = new Core(await createRequire(import.meta.url)(built)());
  const r = core.addBlock('ret', '_oc_return_out', '_oc_return_out_len', view.RET_OUT);
  let s = core.reset();
  assert.equal(r.phase, view.RET_PH.none);
  while (s.phase !== PH.orbit && s.t < 1500) s = core.step(250);
  core.auto(AUTO.return);
  s = core.step(1);
  assert.equal(r.phase, view.RET_PH.wait);
  assert.equal(r.event, view.RET_EV.burn);
  assert.ok(r.tEvent > 0 && r.dv > 80 && r.dv < 200, `the burn in ${r.tEvent} s, ${r.dv} m/s`);
  assert.match(view.returnStatus(r, s).line, /^HOME · WAITING · the burn in/);
});
