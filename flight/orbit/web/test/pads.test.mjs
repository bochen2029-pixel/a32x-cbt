// Sticks, throttles, pedals and game pads, on made-up ones: nobody here has a real one, so what is held is what a person is
// promised whatever they plug in. An axis let go of asks nothing, moves nothing suddenly, and reaches its stops; the guesses
// fly the layouts browsers are written to give; a lever is a place, takes the throttle when it moves and gives it up when a
// key does; a device pulled out mid-turn lets go of the craft; binding takes the thing that was moved, the way it was
// moved; and what is kept comes back the same, or is refused with a reason. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AXES, DEFAULTS, Finder, HOLDS, PRESSES, Pads, STORE, fromText, guess, hatOf, kindOf, labelOf, load, nameOf, place, save, shape, toText } from '../src/pads.js';
import { Rumble } from '../src/rumble.js';

const DT = 1 / 60;
const button = (pressed = false, value = pressed ? 1 : 0) => ({ pressed, value });
// A device as a browser lists it: its name, how many axes and buttons, and where its axes stand.
function device(id, { axes = [], buttons = 0, mapping = '', index = 0 } = {}) {
  return { id, index, mapping, connected: true, axes: [...axes], buttons: Array.from({ length: buttons }, () => button()) };
}
// The layouts: ten places in one order, the hat ninth, let go at 9/7 past the end; and only what there is, the hat two axes.
const WIDE = () => device('A Flight Stick (Vendor: 0abc Product: 0001)', { axes: [0, 0, 0, 0, 0, 0, 1, 0, 0, 3.2857], buttons: 12 });
const COMPACT = () => device('0abc-0001-A Flight Stick', { axes: [0, 0, 0, 1, 0, 0], buttons: 12 });
const THROTTLE = () => device('Some Throttle Unit (Vendor: 0abc Product: 0002)', { axes: [0, 0, 1, 0, 0, 0, 0, 0, 0, 3.2857], buttons: 14 });
const PEDALS = () => device('Rudder Pedals (Vendor: 0abc Product: 0003)', { axes: [-1, -1, 0], buttons: 0 });
const GAMEPAD = () => device('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', { axes: [0, 0, 0, 0], buttons: 17, mapping: 'standard' });

const run = (pads, list, seconds, each = () => {}) => { let last; const n = Math.max(1, Math.round(seconds / DT)); for (let i = 0; i < n; i++) { each(i / n); last = pads.read(list, DT); } return last; };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('an axis that springs back: nothing in the dead zone, growing from nothing, evenly, to exactly its stops', () => {
  for (const a of [{}, { dead: 0.2, curve: 0 }, { dead: 0, curve: 1 }, { lo: -0.8, mid: 0.1, hi: 0.95, dead: 0.1, curve: 0.5 }, { flip: true }]) {
    const { lo, mid, hi, dead } = { ...DEFAULTS, ...a }, sign = a.flip ? -1 : 1;
    assert.equal(shape(mid, a), 0);
    near(shape(hi, a), sign); near(shape(lo, a), -sign);
    near(shape(hi + 0.3, a), sign);   // a reading past what was learnt is the stop
    let was = -sign, most = 0;
    for (let i = 0; i <= 2000; i++) {
      const v = shape(lo + ((hi - lo) * i) / 2000, a);
      assert.ok((v - was) * sign >= -1e-12, 'it turns back');
      most = Math.max(most, Math.abs(v - was));
      was = v;
    }
    assert.ok(most < 0.006, `a step of ${most}`);
    if (dead) { assert.equal(shape(mid + (hi - mid) * dead * 0.99, a), 0); assert.ok(Math.abs(shape(mid + (hi - mid) * (dead + 0.01), a)) < 0.02); }
  }
  assert.equal(shape(NaN), 0);
});

test('a lever is a place: shut through its detent, all the way at the top, and either way round', () => {
  assert.equal(place(-1), 0); assert.equal(place(-0.92), 0); assert.equal(place(1), 1); assert.equal(place(0.97), 1);
  assert.equal(place(1, { flip: true }), 0); assert.equal(place(-1, { flip: true }), 1);
  near(place(0.3, { lo: -0.7, hi: 0.9, idle: 0.1 }), ((0.3 + 0.7) / 1.6 - 0.1) / 0.88);
  let was = 0;
  for (let v = -1; v <= 1; v += 0.001) { const p = place(v); assert.ok(p >= was && p - was < 0.002, `at ${v}`); was = p; }
  assert.equal(place(NaN), 0); assert.equal(place(0, { lo: 1, hi: 1 }), 0);
});

test('a hat on one axis: its eight ways round from up, and let go', () => {
  const ways = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
  ways.forEach((w, k) => assert.deepEqual(hatOf(-1 + (2 * k) / 7), w));
  for (const v of [1.2857, 3.2857, -1.5]) assert.deepEqual(hatOf(v), [0, 0]);
  assert.equal(hatOf(0), null, 'an axis at nought is no hat');
});

test('what a device is, from its name; and its name as people have it', () => {
  assert.equal(nameOf('A Flight Stick (Vendor: 0abc Product: 0001)'), 'A Flight Stick');
  assert.equal(nameOf('0abc-0001-A Flight Stick'), 'A Flight Stick');
  assert.equal(nameOf('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), 'Wireless Controller');
  assert.equal(nameOf('Thing (left)'), 'Thing (left)');
  assert.equal(nameOf(''), 'A game controller');
  assert.deepEqual([GAMEPAD(), WIDE(), COMPACT(), THROTTLE(), PEDALS(), device('A Yoke', { axes: [0, 0, 0] }), device('Button Box', { buttons: 20 })].map(kindOf), ['pad', 'stick', 'stick', 'throttle', 'pedals', 'stick', 'buttons']);
  // every guess binds only what the page has
  for (const d of [GAMEPAD(), WIDE(), COMPACT(), THROTTLE(), PEDALS(), device('A Yoke', { axes: [0, 0, 0] }), device('Button Box', { buttons: 20 }), device('x', { axes: [0, 0] })]) {
    const p = guess(d);
    assert.equal(fromText(toText({ x: p })).error, undefined);
    for (const does of [...Object.values(p.axes).map((a) => a.does), ...Object.values(p.buttons)]) assert.ok(labelOf(does), does);
  }
});

test('an ordinary game pad flies as it always has', () => {
  const pads = new Pads(), g = GAMEPAD();
  assert.deepEqual(pads.read([g], DT).commands, []);
  g.axes = [1, 1, 1, 0];
  let o = pads.read([g], DT);
  near(o.roll, 1); near(o.pitch, 1); near(o.yaw, 1);
  g.axes = [0.1, -0.1, 0.11, 0];   // inside its dead zone
  o = pads.read([g], DT);
  assert.deepEqual([o.roll, o.pitch, o.yaw], [0, 0, 0]);
  g.buttons[7] = button(true, 1);
  near(pads.read([g], DT).rate, 0.8);
  g.buttons[7] = button(false, 0.25);   // a trigger half pulled is half the rate
  near(pads.read([g], DT).rate, 0.2);
  g.buttons[7] = button();
  for (const [i, cmd] of [[0, 'crew'], [1, 'view'], [2, 'sas-next'], [3, 'gear'], [4, 'slower'], [5, 'faster'], [8, 'brake'], [9, 'orbit']]) {
    g.buttons[i] = button(true);
    assert.deepEqual(pads.read([g], DT).commands, [cmd]);
    assert.deepEqual(pads.read([g], DT).commands, [], 'held, it is given once');
    g.buttons[i] = button();
    pads.read([g], DT);
  }
  for (const [i, k, v] of [[12, 'tx', 1], [13, 'tx', -1], [14, 'ty', -1], [15, 'ty', 1]]) { g.buttons[i] = button(true); assert.equal(pads.read([g], DT)[k], v); g.buttons[i] = button(); }
  assert.equal(pads.read([g], DT).lever, null, 'a game pad has no lever');
});

test('a stick, before anyone binds anything, in either of the layouts browsers give', () => {
  for (const [make, twist, slider, hat] of [[WIDE, 5, 6, (d) => { d.axes[9] = -1 + 4 / 7; }], [COMPACT, 2, 3, (d) => { d.axes[4] = 1; }]]) {
    const pads = new Pads(), d = make();
    let o = pads.read([d], DT);
    assert.deepEqual([o.pitch, o.roll, o.yaw, o.lever, o.lookX], [0, 0, 0, null, 0], 'let go of, it asks nothing');
    d.axes[0] = 1; o = pads.read([d], DT); near(o.roll, 1);
    d.axes[0] = 0; d.axes[1] = 1; o = pads.read([d], DT); near(o.pitch, 1);   // pulled back: the nose up
    d.axes[1] = 0; d.axes[twist] = 1; o = pads.read([d], DT); near(o.yaw, 1);
    d.axes[twist] = 0; hat(d); o = pads.read([d], DT); assert.deepEqual([o.lookX, o.lookY], [1, 0]);
    // the slider stands shut at its near end and is open pushed away, where the reading falls
    d.axes[slider] = -1; o = pads.read([d], DT);
    assert.ok(o.took); assert.equal(o.lever.at, 1);
    d.axes[slider] = 1; assert.equal(pads.read([d], DT).lever.at, 0);
    d.buttons[0] = button(true);
    assert.deepEqual(pads.read([d], DT).commands, ['brake'], 'handed the craft parked, the trigger lets the brakes go');
  }
});

test('a stick, a throttle and pedals at once: each does its own, and the lever moved last has the throttle', () => {
  const pads = new Pads(), s = WIDE(), t = THROTTLE(), p = PEDALS(), all = [s, null, t, p];
  run(pads, all, 0.2);
  assert.equal(pads.devices.length, 3);
  s.axes[1] = -0.6; p.axes[2] = 0.7; t.axes[2] = -0.2;
  let o = pads.read(all, DT);
  assert.ok(o.pitch < -0.3 && o.yaw > 0.4 && o.lever.at > 0.5 && o.lever.at < 0.7 && o.lever.name === 'Some Throttle Unit', JSON.stringify(o));
  s.axes[6] = -1;   // and the stick's own slider, moved after
  o = pads.read(all, DT);
  assert.deepEqual([o.lever.at, o.lever.name, o.took], [1, 'A Flight Stick', true]);
  t.axes[2] = 0.9;
  assert.equal(pads.read(all, DT).lever.name, 'Some Throttle Unit');
  s.axes[5] = 1;   // the twist and the pedals together are no more than full
  assert.equal(pads.read(all, DT).yaw, 1);
});

test('the toes brake: nothing until a pedal is first pressed, as hard as it is, and let go with it', () => {
  const pads = new Pads(), p = PEDALS();
  assert.equal(run(pads, [p], 0.5).brake, null);
  p.axes[0] = 1;
  near(pads.read([p], DT).brake, 1);
  p.axes[0] = 0;
  const half = pads.read([p], DT).brake;
  assert.ok(half > 0.35 && half < 0.6, `half way down brakes ${half}`);
  p.axes[0] = -1;
  let o = pads.read([p], DT);
  assert.ok(o.released && o.brake === null);
  assert.equal(pads.read([p], DT).released, false, 'said once');
  // the other way round: pedals that rest at the top of the reading
  const q = PEDALS(); q.axes = [1, 1, 0];
  const other = new Pads();
  run(other, [q], 0.2);
  q.axes[1] = -1;
  near(other.read([q], DT).brake, 1);
});

test('a lever takes the throttle when it moves, not when it shakes or is first seen, and gives it up when told', () => {
  const pads = new Pads(), t = THROTTLE();
  let n = 0;
  t.axes[2] = 0.3;   // left half open from before
  assert.equal(run(pads, [t], 1, () => { t.axes[2] = 0.3 + 0.01 * Math.sin(n++); }).lever, null, 'it took the throttle without being moved');
  t.axes[2] = 0.2;
  let o = pads.read([t], DT);
  assert.ok(o.took && o.lever);
  assert.equal(pads.read([t], DT).took, false, 'said once');
  // a key: the lever lets go, and stays let go while it stands
  pads.letGo();
  assert.equal(run(pads, [t], 1).lever, null);
  assert.ok(pads.waiting() && Math.abs(pads.waiting().at - place(0.2, { flip: true })) < 1e-9, 'where it waits');
  t.axes[2] = 0.1;
  assert.ok(pads.read([t], DT).took);
  assert.equal(pads.waiting(), null);
});

test('a guess set right by the hand: the lever that is moved is the throttle, the axis that springs back is the twist', () => {
  // the lever on an axis nobody would guess
  const pads = new Pads(), t = THROTTLE();
  t.axes[3] = 1; run(pads, [t], 0.3);
  run(pads, [t], 0.5, (k) => { t.axes[3] = 1 - 1.4 * k; });
  run(pads, [t], 1.7);   // and left there
  t.axes[3] = -0.6;
  let o = pads.read([t], DT);
  assert.ok(o.lever && o.lever.at > 0.7, 'the lever moved is not the throttle');
  assert.match(pads.notes.at(-1).text, /axis 4 is the throttle/);
  // a four-axis stick whose third is a lever and whose fourth the twist: the other way about from the guess
  const s = device('Stick', { axes: [0, 0, 1, 0], buttons: 4 }), two = new Pads();
  assert.equal(run(two, [s], 1).yaw, 0, 'a lever at its end yaws the craft from the moment it is seen');
  s.axes[2] = 0.5;
  run(two, [s], 0.1);
  s.axes[2] = -0.5;
  o = run(two, [s], 0.1);
  assert.ok(o.yaw === 0 && o.lever && o.lever.at > 0.6, 'moved, it is the throttle');
  for (let i = 0; i < 2; i++) { s.axes[3] = 0.9; run(two, [s], 0.2); s.axes[3] = 0; run(two, [s], 0.3); }
  s.axes[3] = 1;
  near(two.read([s], DT).yaw, 1);
  // one that reads its middle until it is first moved, and is then left half open: a lever, once it has stood too still for a hand
  const l = device('Stick', { axes: [0, 0, 0, 0], buttons: 4 }), three = new Pads();
  run(three, [l], 0.5);
  l.axes[2] = 0.6;
  assert.ok(run(three, [l], 1).yaw > 0, 'until then it is the twist it was taken for');
  assert.equal(run(three, [l], 4).yaw, 0);
  // but a foot that holds full rudder through a long slip is no lever: eight seconds of it
  const f = PEDALS(), four = new Pads();
  run(four, [f], 0.5);
  f.axes[2] = 1;
  near(run(four, [f], 8).yaw, 1);
  f.axes[2] = 0; run(four, [f], 0.5); f.axes[2] = -1;
  near(run(four, [f], 1).yaw, -1);
  // what a person has bound is never reconsidered
  const mine = new Pads(), m = THROTTLE();
  run(mine, [m], 0.1);
  mine.change(mine.devices[0].key, () => {});
  m.axes[3] = 0.8; run(mine, [m], 3);
  assert.equal(Object.keys(mine.devices[0].profile.axes).join(), '2');
});

test('pulled out in the middle of a turn, a device lets go of the craft and says so; back, it is as it was', () => {
  const pads = new Pads(), s = WIDE(), p = PEDALS();
  s.buttons = Array.from({ length: 12 }, () => button());
  run(pads, [s, p], 0.1);
  pads.change(pads.devices[0].key, (q) => { q.buttons[7] = 'tx+'; });
  pads.notes = [];
  s.axes[0] = 1; s.axes[6] = 0; s.buttons[7] = button(true);
  let o = pads.read([s, p], DT);
  assert.ok(o.roll === 1 && o.tx === 1 && o.lever);
  o = pads.read([null, p], DT);
  assert.deepEqual([o.roll, o.tx, o.lever, o.took], [0, 0, null, false]);
  assert.deepEqual(pads.notes.map((n) => n.text), ['A Flight Stick is gone: the rest fly on, the throttle where it was']);
  o = pads.read([s, p], DT);
  assert.equal(o.roll, 1);
  assert.equal(o.lever, null, 'the lever back takes the throttle without being moved');
  assert.match(pads.notes.at(-1).text, /as you bound it/);
  assert.equal(pads.devices[0].profile.buttons[7], 'tx+');
});

test('two devices of one name are told apart', () => {
  const pads = new Pads(), a = device('Twin', { axes: [0, 0], buttons: 2 }), b = device('Twin', { axes: [0, 0], buttons: 2, index: 1 });
  run(pads, [a, b], 0.1);
  assert.deepEqual(pads.devices.map((d) => d.key), ['Twin', 'Twin #2']);
  pads.change('Twin #2', (p) => { p.axes[0].does = 'yaw'; });
  a.axes[0] = 1; b.axes[0] = -1;
  const o = pads.read([a, b], DT);
  near(o.roll, 1); near(o.yaw, -1);
});

test('nonsense from a browser is no command: readings that are not numbers, empty places, a list that grows', () => {
  const pads = new Pads(), s = WIDE();
  run(pads, [s], 0.1);
  s.axes[0] = NaN; s.axes[1] = Infinity; s.axes[6] = undefined;
  const o = pads.read([null, undefined, s, { id: 'ghost', connected: false, axes: [1, 1], buttons: [] }, { id: 'empty' }], DT);
  for (const k of ['pitch', 'roll', 'yaw', 'rate']) assert.equal(o[k], 0, k);
  assert.equal(pads.devices.length, 1);
  s.axes = [...s.axes, 1, 1]; s.buttons.push(button(true));
  assert.doesNotThrow(() => pads.read([s], DT));
});

// ---- binding ---------------------------------------------------------------------------------------------------------

const seek = (pads, finder, list, seconds, each) => { let f = null; const n = Math.round(seconds / DT); for (let i = 0; i < n && !f; i++) { each(i / n); pads.quiet = true; pads.read(list, DT); f = finder.look(pads.devices, DT); } pads.quiet = false; return f; };

test('bound by moving it: the axis that was moved, the way asked for being +, its middle and ends learnt', () => {
  const pads = new Pads(), s = WIDE();
  s.axes[3] = 0.05;   // its middle is a little off, and it only reaches 0.8 one way
  run(pads, [s], 0.1);
  const finder = new Finder('pitch', pads.devices);
  // the others tremble meanwhile; this one goes over the negative way, back and settles
  const f = seek(pads, finder, [s], 1.5, (k) => { s.axes[0] = 0.02 * Math.sin(40 * k); s.axes[3] = k < 0.4 ? 0.05 - 2.1 * k : k < 0.6 ? 0.05 - 4.2 * (0.6 - k) : 0.05; });
  assert.ok(f, 'nothing found');
  assert.equal(f.axis, 3);
  assert.equal(f.range.flip, true);
  near(f.range.mid, 0.05, 0.03);
  pads.bind('pitch', f);
  const p = pads.devices[0].profile;
  assert.equal(p.axes[3].does, 'pitch'); assert.equal(p.axes[1], undefined, 'the old pitch is let go of'); assert.equal(p.guessed, undefined);
  s.axes[0] = 0; s.axes[3] = -0.8;
  assert.ok(pads.read([s], DT).pitch > 0.9);
  s.axes[3] = 0.05;
  assert.equal(pads.read([s], DT).pitch, 0);
});

test('a lever bound by running it to both ends: + is the end it was last pushed to, and its ends are where it went', () => {
  const pads = new Pads(), t = device('Levers', { axes: [0.4, 0, 0.2], buttons: 1 });
  run(pads, [t], 0.1);
  const f = seek(pads, new Finder('throttle', pads.devices), [t], 3, (k) => { t.axes[2] = k < 0.2 ? 0.2 + 3 * k : k < 0.5 ? 0.8 : k < 0.7 ? 0.8 - 7 * (k - 0.5) : -0.6; });
  // it rests at the near end first, for more than half a second: that is not yet both ends
  assert.ok(f && f.axis === 2, JSON.stringify(f));
  assert.deepEqual([f.range.lo < -0.55, f.range.hi > 0.75, f.range.flip], [true, true, true]);
  pads.bind('throttle', f);
  t.axes[2] = -0.6; assert.equal(pads.read([t], DT).lever?.at ?? place(-0.6, pads.devices[0].profile.axes[2]), 1);
  assert.equal(place(0.8, pads.devices[0].profile.axes[2]), 0);
});

test('a button bound by pressing it: one held from before does not count, and takes its old work from the button that had it', () => {
  const pads = new Pads(), s = WIDE();
  s.buttons[2] = button(true);
  run(pads, [s], 0.1);
  const f = seek(pads, new Finder('gear', pads.devices), [s], 1, (k) => { s.buttons[5] = button(k > 0.5); });
  assert.equal(f.button, 5);
  pads.bind('gear', f);
  const p = pads.devices[0].profile;
  assert.equal(p.buttons[5], 'gear'); assert.equal(p.buttons[3], undefined);
  // and nothing pressed or moved while binding reached the craft
  s.buttons[4] = button(true);
  pads.quiet = true; s.axes[0] = 1;
  const o = pads.read([s], DT);
  assert.deepEqual([o.roll, o.commands.length], [0, 0]);
});

test('a hat found by pushing it, on its one odd axis', () => {
  const pads = new Pads(), s = WIDE();
  run(pads, [s], 0.1);
  const f = seek(pads, new Finder('look', pads.devices), [s], 1, (k) => { s.axes[9] = k < 0.5 ? 3.2857 : -1; });
  assert.equal(f.hat, '9');
});

// ---- kept ------------------------------------------------------------------------------------------------------------

test('what is bound is kept by device, comes back the same, and carries as text', () => {
  const shelf = {}, storage = () => ({ getItem: (k) => shelf[k] ?? null, setItem: (k, v) => { shelf[k] = v; }, removeItem: (k) => { delete shelf[k]; } });
  const pads = new Pads(load(storage)), s = WIDE();
  run(pads, [s], 0.1);
  pads.change(pads.devices[0].key, (p) => { p.axes[0].curve = 0.7; p.buttons[1] = 'tv'; p.hats[9] = 'thrusters'; });
  assert.equal(save(storage, pads.saved), true);
  assert.ok(shelf[STORE]);
  const again = new Pads(load(storage));
  run(again, [s], 0.1);
  assert.deepEqual(again.devices[0].profile, pads.devices[0].profile);
  assert.deepEqual(fromText(toText(pads.saved)).devices, load(storage));
  // forgotten, it is guessed at again, and nothing is left on the shelf
  again.forget(again.devices[0].key);
  assert.equal(again.devices[0].profile.guessed, true);
  save(storage, again.saved);
  assert.equal(shelf[STORE], undefined);
});

test('a page that may keep nothing flies on, and text that is not ours is refused with a reason', () => {
  const no = () => { throw new Error('refused'); };
  assert.deepEqual(load(no), {}); assert.equal(save(no, { a: guess(WIDE()) }), false);
  assert.deepEqual(load(() => ({ getItem: () => '{broken' })), {});
  const good = JSON.parse(toText({ 'A Stick': guess(WIDE()) }));
  const bad = [
    ['hello', /does not read/], ['{}', /not this page's/], [JSON.stringify({ ...good, version: 2 }), /version 2/], [JSON.stringify({ ...good, devices: [] }), /names no devices/],
    [JSON.stringify({ ...good, devices: { S: { axes: { 0: { does: 'constructor' } } } } }), /has not got/],
    [JSON.stringify({ ...good, devices: { S: { axes: { 0: { does: 'roll', lo: 1, hi: -1 } } } } }), /no travel/],
    [JSON.stringify({ ...good, devices: { S: { axes: { 0: { does: 'roll', dead: 'x' } } } } }), /no number/],
    [JSON.stringify({ ...good, devices: { S: { axes: { 0: { does: 'roll', curve: 3 } } } } }), /out of range/],
    [JSON.stringify({ ...good, devices: { S: { buttons: { 0: 'launch' } } } }), /has not got/],
    [JSON.stringify({ ...good, devices: { S: { buttons: { '-1': 'gear' } } } }), /no button/],
    [JSON.stringify({ ...good, devices: { S: { hats: { 9: 'fire' } } } }), /has not got/],
  ];
  for (const [text, why] of bad) assert.match(fromText(text).error || '', why, text.slice(0, 90));
  assert.equal(fromText(JSON.stringify(good)).error, undefined);
});

test('everything that can be bound has a name, and asks to be moved in words', () => {
  for (const [k, a] of Object.entries(AXES)) assert.ok(a.label && a.ask, k);
  for (const does of [...Object.keys(PRESSES), ...Object.keys(HOLDS)]) assert.ok(labelOf(does), does);
  assert.equal(new Set([...Object.keys(PRESSES), ...Object.keys(HOLDS), ...Object.keys(AXES)]).size, Object.keys(PRESSES).length + Object.keys(HOLDS).length + Object.keys(AXES).length, 'one word for two things');
});

// ---- rumble.js ------------------------------------------------------------------------------------------------------

test('a pad shakes with what happens, as hard as it was, and is still when nothing does', () => {
  const r = new Rumble(), s = { t: 100, crashed: 0, mach: 0.5, qbar: 9000, onGround: 0, tas: 125, alpha: 6, throttle: 0.2 };
  const ret = { tdT: -1, touched: 0, tdSink: 0, glow: 0 }, deck = { tdT: -1, onDeck: 0, tdSink: 0 }, dock = { cT: 0, cSpeed: 0 }, now = { s, ret, deck, dock };
  const step = (more = {}, dt = 0.02) => { Object.assign(s, { t: s.t + dt }, more); return r.feel(now, dt); };
  assert.equal(step(), null);
  assert.equal(step(), null, 'level flight');
  // down on the runway, gently and hard: once each, and then the roll's hum, less as it slows, and nothing at rest
  Object.assign(ret, { tdT: 100.05, touched: 1, tdSink: 0.6 });
  const soft = step({ onGround: 1 });
  assert.ok(soft.strong > 0.3 && soft.strong < 0.5 && soft.s < 0.3, JSON.stringify(soft));
  const hums = [];
  for (let i = 0; i < 100; i++) { const f = step(); if (f) hums.push(f); }
  assert.ok(hums.length >= 15 && hums.length <= 22 && hums.every((f) => f.weak > 0.2 && f.weak < 0.35 && f.strong < 0.1), `${hums.length} hums, ${JSON.stringify(hums[3])}`);
  assert.ok(hums.every((f) => f.s > 0.1), 'each a little longer than the wait for the next');
  Object.assign(s, { tas: 0, throttle: 0 });
  for (let i = 0; i < 30; i++) assert.equal(step(), null, 'at rest');
  Object.assign(deck, { tdT: 103, tdSink: 2.9 });
  assert.ok(step().strong > 0.9, 'a hard one');
  // through Mach 1, either way, in air there is something of; not in the thin
  Object.assign(s, { onGround: 0, tas: 340, mach: 0.99 });
  for (let i = 0; i < 40; i++) step();
  assert.ok(step({ mach: 1.01 }).strong > 0.7);
  for (let i = 0; i < 40; i++) step();
  assert.ok(step({ mach: 0.99 }));
  for (let i = 0; i < 40; i++) step({ qbar: 100 });
  assert.equal(step({ mach: 1.02 }), null);
  // the wing past what it will bear
  Object.assign(s, { qbar: 9000, alpha: 30 });
  for (let i = 0; i < 10; i++) step();
  assert.ok(Array.from({ length: 10 }, () => step()).some((f) => f && f.weak > 0.4));
  // the flight waiting, and a clock that jumps, are not felt
  Object.assign(ret, { tdT: 500 });
  assert.equal(r.feel(now, 0.02), null, 'paused');
  s.t = 900;
  Object.assign(deck, { tdT: 899 });
  assert.equal(r.feel(now, 0.02), null, 'skipped ahead over it');
});

test('only what has motors is shaken, not what was told to keep still, and a refusal is no fault', () => {
  const asked = [], motor = (id) => ({ playEffect: (kind, e) => { asked.push([id, kind, e.duration, e.strongMagnitude, e.weakMagnitude]); return Promise.reject(new Error('not now')); } });
  const pad = (id, more) => ({ id, index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array(17).fill({ pressed: false, value: 0 }), ...more });
  const P = new Pads(), old = pad('Old', { hapticActuators: [{ pulse: (v, ms) => { asked.push(['old', v, ms]); throw new Error('no'); } }] });
  P.read([pad('One', { vibrationActuator: motor('one') }), pad('Two', { vibrationActuator: motor('two') }), pad('Plain', {}), old], 0.02);
  P.change('Two', (p) => { p.still = true; });
  P.shake({ strong: 0.5, weak: 0.25, s: 0.2 });
  assert.deepEqual(asked, [['one', 'dual-rumble', 200, 0.5, 0.25], ['old', 0.5, 200]]);
  assert.equal(fromText(toText(P.saved)).devices.Two.still, true, 'kept with the rest');
  assert.equal(fromText(toText({ X: { kind: 'pad', axes: {}, buttons: {}, hats: {}, still: 'yes' } })).devices.X.still, undefined);
});
