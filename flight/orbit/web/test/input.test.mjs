// The keys as a person presses them: a focused button keeps its own Enter, Shift held (for +, or from habit) does
// not stop the time keys, Ctrl is the browser's and not the throttle's, and the help has a list for a touch
// screen. MIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HELP, HELP_TOUCH, Input } from '../src/input.js';
import { readFileSync } from 'node:fs';

// Input listens on the window and the canvas; neither is needed to press its keys here.
const quiet = { addEventListener() {} };
globalThis.window ??= quiet;

function press(input, key, more = {}) {
  let prevented = false;
  const e = { key, code: more.code, target: more.target || { tagName: 'CANVAS' }, repeat: false, shiftKey: !!more.shift, ctrlKey: !!more.ctrl, metaKey: false, altKey: false,
    preventDefault() { prevented = true; } };
  input.key(e, true);
  input.key({ ...e, preventDefault() {} }, false);
  const c = input.commands;
  input.commands = [];
  return { commands: c, prevented };
}

test('Enter and Space on a button with the keyboard\'s focus are the button\'s; elsewhere they are the page\'s', () => {
  const input = new Input(quiet);
  assert.deepEqual(press(input, 'Enter').commands, ['walk']);
  assert.deepEqual(press(input, ' ').commands, ['crew']);
  // Tab to VIEW and press Enter: the button's click, not the walk as well (a mouse's click leaves no focus, hud.js)
  assert.deepEqual(press(input, 'Enter', { target: { tagName: 'BUTTON' } }).commands, []);
  assert.deepEqual(press(input, ' ', { target: { tagName: 'BUTTON' } }).commands, []);
  assert.deepEqual(press(input, 'g', { target: { tagName: 'BUTTON' } }).commands, ['gear']);
});

test('with Shift held (for +, or from habit), the time and hold keys still work', () => {
  const input = new Input(quiet);
  assert.deepEqual(press(input, '>', { code: 'Period', shift: true }).commands, ['faster']);
  assert.deepEqual(press(input, '<', { code: 'Comma', shift: true }).commands, ['slower']);
  assert.deepEqual(press(input, '%', { code: 'Digit5', shift: true }).commands, ['sas4']);
  assert.deepEqual(press(input, '*', { code: 'Digit8', shift: true }).commands, ['fd']);
  assert.deepEqual(press(input, 'N', { code: 'KeyN', shift: true }).commands, []);   // shift-N is the map's own
  assert.deepEqual(press(input, ';', { code: 'Comma' }).commands, []);               // a layout's own key, unshifted, is left alone
});

test('Ctrl is the browser\'s: the page takes no shortcut from it, and flies nothing with it', () => {
  const input = new Input(quiet);
  assert.equal(press(input, 's', { ctrl: true }).prevented, false);   // Ctrl-S is the browser's again: Ctrl flies nothing
  assert.equal(press(input, 'd', { ctrl: true }).prevented, false);
  assert.equal(press(input, 's').prevented, false);
  assert.ok(input.held.size === 0, 'every key let go is let go');
  assert.doesNotMatch(HELP.map(([k, v]) => `${k} ${v}`).join(' '), /Ctrl/, 'the help offers no Ctrl key');
});

test('the help has a list for a touch screen, by its buttons, with no keyboard\'s keys in it', () => {
  const keys = HELP_TOUCH.map(([k]) => k).join(' ');
  for (const b of ['TOUR', 'CREW', 'TO ORBIT', 'MORE', 'DOCK', 'WALK', 'RETURN', 'HOLD', 'BRAKES', 'MAP', 'RESTART']) assert.match(keys, new RegExp(b));
  assert.doesNotMatch(keys, /Shift|Ctrl|Space|Backspace/);
  assert.ok(HELP.length > 20);
});

test('the throttle on = and − (and +), held; Shift and Ctrl move it no more, so no flying hand rests on Ctrl', () => {
  const input = new Input(quiet);
  const hold = (key, seconds) => {
    input.key({ key, code: '', target: { tagName: 'CANVAS' }, repeat: false, shiftKey: key === '+', ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} }, true);
    for (let i = 0; i < seconds * 10; i++) input.poll(0.1);
    input.key({ key, code: '', target: { tagName: 'CANVAS' }, repeat: false, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} }, false);
    input.commands = [];
  };
  input.hands.throttle = 0.5;
  hold('=', 0.5);
  assert.ok(Math.abs(input.hands.throttle - 0.8) < 1e-9, `= for half a second: ${input.hands.throttle}`);
  hold('-', 1);
  assert.ok(Math.abs(input.hands.throttle - 0.2) < 1e-9, `− for a second: ${input.hands.throttle}`);
  hold('+', 0.5);   // = with Shift held
  assert.ok(Math.abs(input.hands.throttle - 0.5) < 1e-9, `+ for half a second: ${input.hands.throttle}`);
  hold('Control', 1);
  assert.ok(Math.abs(input.hands.throttle - 0.5) < 1e-9, `Ctrl held a second moves nothing: ${input.hands.throttle}`);
  hold('Shift', 1);
  assert.ok(Math.abs(input.hands.throttle - 0.5) < 1e-9, `nor Shift: ${input.hands.throttle}`);
});

// tour.js imports three.js by way of the views, so its hand keys are read from its source, as written.
test('a hand on the throttle\'s keys ends the tour, as a hand on the stick\'s does; Shift and Ctrl alone do not', () => {
  const src = readFileSync(new URL('../src/tour.js', import.meta.url), 'utf8');
  const list = /HAND_KEYS = new Set\((\[[^\]]*\])\)/.exec(src);
  assert.ok(list, 'tour.js declares its hand keys');
  const hands = new Set(JSON.parse(list[1].replace(/'/g, '"')));
  for (const k of ['w', 's', 'a', 'd', 'q', 'e', 'ArrowUp', '=', '+', '-']) assert.ok(hands.has(k), `${k} takes over`);
  for (const k of ['Shift', 'Control']) assert.ok(!hands.has(k), `${k} alone does not`);
});

// ---- the hands together: keys, the screen, a stick and a lever (pads.js) --------------------------------------------

const DT = 1 / 60;
let plugged = [];
Object.defineProperty(globalThis.navigator, 'getGamepads', { configurable: true, value: () => { if (plugged === 'refused') throw new Error('SecurityError'); return plugged; } });
const plug = (...list) => { plugged = list; };
const stick = () => ({ id: 'A Flight Stick', mapping: '', connected: true, axes: [0, 0, 0, 1, 0, 0], buttons: Array.from({ length: 12 }, () => ({ pressed: false, value: 0 })) });
const event = (key, more = {}) => ({ key, code: '', target: { tagName: 'CANVAS' }, repeat: false, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {}, ...more });
const polls = (input, seconds, each = () => {}) => { const got = []; for (let i = 0; i < Math.round(seconds / DT); i++) { each(i * DT); got.push(...input.poll(DT)); } return got; };
const close = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test('the lever takes the throttle when it moves and gives it up to a key, the crew and the deck; no two fight over it', () => {
  const input = new Input(quiet), s = stick();
  plug(s);
  input.hands.throttle = 0.9;                  // as a crew hands it over
  polls(input, 1);
  assert.equal(input.hands.throttle, 0.9, 'a lever that has not moved took the throttle');
  s.axes[3] = -0.2;
  const got = polls(input, 0.1);
  const at = input.hands.throttle;
  assert.ok(at > 0.5 && at < 0.65, `at ${at}`);
  assert.deepEqual(got, ['hand-throttle'], 'a hand on the throttle, said once');
  // = held: the key has it, though the lever is moved under it; let go, it stays where the key left it
  input.key(event('='), true);
  polls(input, 0.25, (t) => { s.axes[3] = -0.2 + 0.8 * t; });
  close(input.hands.throttle, at + 0.6 * 0.25, 0.02);
  input.key(event('='), false);
  const kept = input.hands.throttle;
  polls(input, 1);
  assert.equal(input.hands.throttle, kept);
  s.axes[3] = 1;                               // pulled right back: shut, exactly
  polls(input, 0.1);
  assert.equal(input.hands.throttle, 0);
  input.hands.throttle = 0.5;                  // the deck's hold puts its middle in the hands
  polls(input, 0.5);
  assert.equal(input.hands.throttle, 0.5, 'the lever took it back without being moved');
  s.axes[3] = -1;
  polls(input, 0.1);
  assert.equal(input.hands.throttle, 1);
});

test('the stick and the keys together are no more than full, and the stick let go asks nothing', () => {
  const input = new Input(quiet), s = stick();
  plug(s);
  polls(input, 0.1);
  s.axes[0] = 0.8; s.axes[1] = -1;
  input.key(event('d'), true);
  polls(input, 0.05);
  assert.equal(input.hands.roll, 1); close(input.hands.pitch, -1);
  input.key(event('d'), false);
  input.key(event('a'), true);                 // and one against the other: the difference
  polls(input, 0.05);
  assert.ok(input.hands.roll < 0 && input.hands.roll > -0.5, `${input.hands.roll}`);
  input.key(event('a'), false);
  s.axes[0] = 0.03; s.axes[1] = -0.02;
  polls(input, 0.05);
  assert.deepEqual([input.hands.roll, input.hands.pitch], [0, 0]);
  // pulled out hard over, the craft is not left rolling
  s.axes[0] = 1; polls(input, 0.05); assert.equal(input.hands.roll, 1);
  plug(null); polls(input, 0.05); assert.equal(input.hands.roll, 0);
});

test('a hand on the stick ends the tour as a hand on the keys does: once, when it is well over, not when it trembles', () => {
  const input = new Input(quiet), s = stick();
  plug(s);
  assert.deepEqual(polls(input, 0.5, (t) => { s.axes[0] = 0.1 * Math.sin(50 * t); }), []);
  s.axes[0] = 0.9;
  assert.deepEqual(polls(input, 0.5), ['hand-throttle']);
  s.axes[0] = 0; polls(input, 0.1); s.axes[1] = 0.9;
  assert.deepEqual(polls(input, 0.1), ['hand-throttle']);
});

test('the hat turns the eye while it is held and lets it come back to where the drag had it', () => {
  const input = new Input(quiet), s = stick();
  plug(s);
  input.look.az = 0.4;
  polls(input, 0.1);
  assert.equal(input.look.az, 0.4);
  s.axes[4] = 1;
  polls(input, 1);
  close(input.look.az, 0.4 + 1.75, 0.01);
  input.look.az += 0.1;                        // dragged meanwhile
  s.axes[4] = 0;
  polls(input, 2);
  close(input.look.az, 0.5, 1e-3);
  close(input.look.el, 0.2, 1e-9);
  s.axes[4] = 1; polls(input, 1); input.look.az = 0; s.axes[4] = 0; polls(input, 1);   // the view set straight under it
  assert.equal(input.look.az, 0);
});

test('the toes brake, and let the parking brake go with them; a trigger bound to the brakes gives the page its command', () => {
  const input = new Input(quiet), pedals = { id: 'Rudder Pedals', mapping: '', connected: true, axes: [-1, -1, 0], buttons: [] }, s = stick();
  plug(s, pedals);
  polls(input, 0.2);
  assert.equal(input.hands.brake, 1, 'parked');
  pedals.axes[0] = 0.2; polls(input, 0.1);
  assert.ok(input.hands.brake > 0.4 && input.hands.brake < 0.8);
  pedals.axes[0] = -1; polls(input, 0.1);
  assert.equal(input.hands.brake, 0);
  s.buttons[0] = { pressed: true, value: 1 };
  assert.deepEqual(polls(input, 0.2), ['brake']);
});

test('a frame that refuses the page its game controllers leaves the keys flying, and the page knows', () => {
  const input = new Input(quiet);
  plugged = 'refused';
  input.key(event('w'), true);
  polls(input, 0.05);
  assert.equal(input.hands.pitch, -1);
  assert.equal(input.padsRefused, true);
  plug();
  polls(input, 0.05);
  assert.equal(input.padsRefused, false);
});

test('typing in a box of text flies nothing', () => {
  const input = new Input(quiet);
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) input.key(event('g', { target: { tagName } }), true);
  assert.deepEqual(input.poll(DT), []);
  assert.equal(input.held.size, 0);
});
