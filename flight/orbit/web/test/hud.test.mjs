// What the readouts say. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO, PH } from '../src/core.js';
import { DOCK } from '../src/dock-hud.js';
import { Hud, REACH, ROOM, few, fixed, fmtClock, fmtDistance, inReach, mission, readouts, ringMark, status } from '../src/hud.js';

test('distances in a pilot\'s units', () => {
  assert.equal(fmtDistance(651), '651 m');
  assert.equal(fmtDistance(1500), '1.50 km');
  assert.equal(fmtDistance(25000), '25.0 km');
  assert.equal(fmtDistance(3444000), '3444 km');
  assert.equal(fmtClock(754), '12:34');
  // a day's wait for a pass reads in hours, not as 1263 minutes
  assert.equal(fmtClock(75804), '21:03:24');
  assert.equal(fmtClock(3599), '59:59');
  // counted down to the brakes, and up from them: a pilot who takes it at once is not at T+0 for twenty seconds
  assert.deepEqual([0, 0.02, 12.5, 19.99, 20, 81].map(mission), ['T−00:20', 'T−00:20', 'T−00:08', 'T−00:01', 'T+00:00', 'T+01:01']);
});

test('a readout that rounds to nought reads as nought, never minus nought', () => {
  assert.equal(fixed(-0.2), '0');
  assert.equal(fixed(-0.04, 1), '0.0');
  assert.equal(fixed(-0.06, 1), '-0.1');
  assert.equal(fixed(12.345, 1), '12.3');
});

const s = {
  auto: AUTO.crew, phase: PH.hold, window: 19.2, crashed: 0, ringRange: 25000, portRange: 900, onGround: 1, qbar: 0, sas: 0, vrelE: 0.3, vrelN: 0.2, vrelU: 0,
};

test('the status line says what the craft does and what the pilot can do next', () => {
  assert.equal(status(s, 1).line, 'CREW · HOLD · brakes off in 19 s');
  assert.match(status(s, 1).hint, /^Space/);
  assert.match(status(s, 1).hint, /H: the keys$/);   // the help is not always shown at the start: the hint names it
  assert.match(status(s, 1, true).hint, /^CREW/);
  assert.equal(status({ ...s, phase: PH.orbit }, 1).line, 'CREW · IN ORBIT · the Ring 25.0 km ahead');
  assert.equal(status({ ...s, auto: AUTO.approach, portRange: 3 }, 1).line, 'APPROACH · HOLDING 300 m OFF THE HUB PORT');
  assert.equal(status({ ...s, auto: AUTO.off, onGround: 0, qbar: 0, sas: 3 }, 1).line, 'HAND · let go, and it points at the Ring');
  // the law the core flies (OC_AIR_LAW), not a guess from the dynamic pressure: between its 200 and 400 Pa
  // either may hold, by which way the craft came
  assert.match(status({ ...s, auto: AUTO.off, onGround: 0, qbar: 300, airLaw: 1, sas: 0 }, 1).line, /^HAND · let go, and it holds the pitch and bank you leave$/);
  assert.match(status({ ...s, auto: AUTO.off, onGround: 0, qbar: 300, airLaw: 0, sas: 0 }, 1).line, /^HAND · let go, and it holds still$/);
  assert.equal(status({ ...s, crashed: 1 }, 1).line, 'CRASHED');
});

test('the approach is offered only where the core takes it, and the next step when it holds', () => {
  assert.deepEqual(REACH, { m: DOCK.engageM, speed: DOCK.engageSpeed });   // the core's reach, as docking's has it
  const orbit = { ...s, phase: PH.orbit };
  assert.ok(inReach(orbit));
  assert.match(status(orbit, 1).hint, /T: the crew flies the approach/);
  // up by hand, the crew's orbit can leave the Ring 230 km off and opening at 700 m/s (2026-11-21's play-test):
  // T and DOCK are refused there, so the hint is the way home
  const far = { ...orbit, ringRange: 228700, vrelE: 713, vrelN: 150 };
  assert.ok(!inReach(far));
  assert.equal(status(far, 1).line, 'CREW · IN ORBIT · the Ring 228.7 km away, passing at 729 m/s');
  assert.doesNotMatch(status(far, 1).hint, /approach$|T:/);
  assert.match(status(far, 1).hint, /R: the crew flies home/);
  assert.match(status(far, 1, true).hint, /RETURN: the crew flies home/);
  assert.ok(!inReach({ ...orbit, vrelE: 60 }));   // near, but passing too fast
  // held off the hub's port, the next step is docking
  const held = { ...s, auto: AUTO.approach, portRange: 3 };
  assert.match(status(held, 1).hint, /^P: the crew docks/);
  assert.match(status(held, 1, true).hint, /^DOCK: the crew docks/);
  assert.equal(status({ ...held, portRange: 2400 }, 1).hint, 'Space: take the controls');
});

test('a pilot handed the craft parked is told how to let the brakes go, and the readouts show them held', () => {
  const parked = { ...s, auto: AUTO.off, onGround: 1, airLaw: 1, tas: 0, alt: 3, vs: 0, gear: 1 };
  assert.equal(status(parked, 1, false, { throttle: 0, brake: 1 }).hint, 'B: let the brakes go');
  assert.equal(status(parked, 1, true, { throttle: 0, brake: 1 }).hint, 'BRAKES: let them go');   // a phone has no B: the button is under the thumb (front.js)
  assert.equal(status(parked, 1, false, { throttle: 0, brake: 0 }).hint, 'hold the = key for power');     // and then the next thing (front.test.mjs flies it)
  assert.equal(status({ ...parked, onGround: 0 }, 1, false, { throttle: 0, brake: 1 }).hint, '');
  assert.equal(status({ ...parked, auto: AUTO.crew, phase: PH.roll }, 1, false, { brake: 1 }).hint, 'Space: take the controls · .: faster');
});

const flying = {
  ...s, auto: AUTO.off, t: 75824, alt: 3, vs: -0.3, tas: 0, mach: 0, qbar: 0, pitch: -0.02, roll: -0.04, hdg: 180, alpha: -0.01, beta: 0, g: 1,
  vorb: 390, apo: 3, peri: -6e6, inc: 32.9, throttle: 0, prop: 30000, gear: 1, ringRate: -6624, onGround: 1,
};

test('the readouts: the warp while skipping, no minus nought, the brakes the pilot holds', () => {
  const desk = readouts(flying, { warp: 'MAX', view: 'chase', hands: { brake: 1 } }).split('\n');
  assert.match(desk[0], /^T\+21:03:24 {3}WARP MAX {3}VIEW chase$/);   // not "MAX×", and hours for a long flight
  assert.match(desk[1], /VS \+0 m\/s$/);
  assert.match(desk[3], /pitch 0\.0° {2}bank 0\.0°/);
  assert.match(desk[4], /α 0\.0°/);
  assert.match(desk[6], /gear DOWN {3}BRAKES$/);
  assert.doesNotMatch(readouts(flying, { warp: 5, view: 'chase', hands: { brake: 0 } }), /BRAKES/);
  assert.match(readouts(flying, { warp: 5, view: 'chase', hands: { brake: 0 } }), /WARP 5×/);
  assert.match(readouts(flying, { warp: 0, view: 'chase', hands: { brake: 0 } }), /WARP 0× paused {3}VIEW/);   // TIME − at one to one stops it
  const phone = readouts(flying, { warp: 'MAX', view: 'chase', hands: { brake: 1 } }, true, ['FD x']).split('\n');
  assert.match(phone[0], /^T\+21:03:24 {2}MAX {2}chase$/);
  assert.match(phone[1], /VS \+0$/);
  assert.match(phone[4], /BRAKES$/);
  assert.equal(phone[phone.length - 1], 'FD x');
});

test('the few numbers are in words, and say what is so: in the air, on the way up and down, in orbit, at the Ring', () => {
  const at = (more, view = {}, extra = []) => few({ ...flying, onGround: 0, gear: 0, prop: 15000, throttle: 0.12, ringRange: 1.29e7, ...more }, { warp: 1, view: 'chase', ...view }, extra).split('\n');
  assert.deepEqual(at({ t: 9901, alt: 3000, tas: 200, mach: 0.61, vs: 0.3 }), ['T+2:44:41   TIME 1×   VIEW chase', 'SPEED   200 m/s   Mach 0.61   1.0 g', 'HEIGHT  3.00 km   level', 'POWER   12%   propellant 50%']);
  assert.equal(at({ alt: 752, tas: 125, mach: 0.37, vs: -6.2, gear: 1 })[2], 'HEIGHT  752 m   sinking 6 m/s');
  assert.match(at({ gear: 1 })[3], /gear DOWN$/);
  assert.match(at({ gear: 1, onGround: 1 }, { hands: { brake: 1 } })[3], /gear DOWN {3}BRAKES$/);
  const up = { alt: 101000, vorb: 1624, vs: 738, apo: 130600, peri: -6e6 };
  assert.deepEqual(at(up).slice(1, 4), ['SPEED   1.62 km/s   1.0 g', 'HEIGHT  101.0 km   climbing 738 m/s', 'ORBIT   not yet: it would top out at 130.6 km']);
  assert.equal(at({ ...up, vs: -174, apo: 500300 })[3], 'ORBIT   none: on the way down');
  assert.equal(at({ ...up, vs: 0, apo: 501200, peri: 500000 })[3], 'ORBIT   500.0 km to 501.2 km up');
  assert.deepEqual(at({ alt: 5e5, ringRange: 25000, ringRate: -0.31, g: 0 }).slice(1), ['RING    25.0 km   closing 0.3 m/s   0.0 g', 'POWER   12%   propellant 50%']);
  assert.equal(at({ alt: 5e5, ringRange: 4997, ringRate: 0.02 })[1], 'RING    5.00 km   1.0 g', 'parked on the deck it neither closes nor opens');
  assert.equal(at({}, { warp: 0 })[0].split('   ')[1], 'TIME 0× paused');
  // of the features' lines, how a landing went and a lever out of its place, and none that a display on the view repeats
  const extra = ['UTC 2026-11-12 21:45:01', 'FD   TERMINAL AREA  bank R 40°', 'DOWN 432 m past the threshold', 'THR  the lever stands at 70%', 'DOCK CLOSING'];
  assert.deepEqual(at({}, {}, extra).slice(4), ['DOWN 432 m past the threshold', 'THR  the lever stands at 70%']);
});

test('the Ring\'s mark has its name, and by the hub no number beside the docking\'s own', () => {
  assert.equal(ringMark({ ringRange: 2528e3 }), `the Ring · ${fmtDistance(2528e3)}`);
  assert.equal(ringMark({ ringRange: 650 }), 'the Ring');
});

test('a laptop\'s window lists the few, a large one all; the pilot\'s own choice holds in either, and is kept', () => {
  const kept = {}, had = { window: globalThis.window, storage: globalThis.localStorage };
  const page = (w, h) => {
    globalThis.window = { innerWidth: w, innerHeight: h, addEventListener() {}, localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); } } };
    const part = () => ({ style: {}, dataset: {}, textContent: '' }), parts = {};
    return new Hud({ querySelector: (q) => (q === '#buttons' || q === '#btn-more' ? null : (parts[q] ||= part())) });
  };
  const shows = (hud) => { hud.next = 0; hud.draw({ ...flying, ringRange: 1.29e7 }, { warp: 1, view: 'chase' }, { velocity: null, ring: null }, 1e6); return [/^ORB /m.test(hud.lines.textContent) ? 'all' : 'few', hud.lines.dataset.more]; };
  try {
    for (const [w, h] of [[1366, 641], [1536, 730], [1440, 900 - 130]]) assert.deepEqual(shows(page(w, h)), ['few', '\' more'], `${w} × ${h}`);
    for (const [w, h] of [[1920, 950], [2560, 1300], [ROOM.w, ROOM.h]]) assert.deepEqual(shows(page(w, h)), ['all', '\' fewer'], `${w} × ${h}`);
    const hud = page(1366, 641);
    assert.equal(hud.numbers(), 'Every number');
    assert.equal(shows(hud)[0], 'all');
    assert.equal(shows(page(1366, 641))[0], 'all', 'the next visit has it as it was left');
    assert.equal(page(1366, 641).numbers(), 'The few numbers you fly by');
    assert.equal(shows(page(1920, 950))[0], 'few');
  } finally { globalThis.window = had.window; }
});
