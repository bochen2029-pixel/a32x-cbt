// The pilot's hands: the keyboard, sticks, throttles, pedals and game pads (pads.js), and the screen's own stick and
// buttons. Every source ends in one set of controls for the core and a few commands for the page, and none fights another:
// what springs back (the stick, the pedals, the keys held) adds up, to no more than full; the throttle is one setting that
// whoever moved it last has, a lever's being where it stands until a key, the screen or a crew handing over sets it, and
// again once it is moved; and what lets go, or is pulled out, asks nothing more. MIT.

import { Pads, load } from './pads.js';

// The help: pages, each what a pilot looks for at one time, their rows a key and what it does. HELP and HELP_TOUCH are the
// rows alone.
export const HELP_PAGES = [
  { name: 'To begin with', rows: [
    ['0', 'the tour: the whole loop flown by the crew, with words; any key takes over'],
    ['Shift-0', 'the landing: the hub, the glide path and the pad, flown and told in two and a half minutes'],
    ['\\', 'start at: twelve places to begin, the runway, the Ring, the mountains, the sea; C there: challenges'],
    ['F4', 'the display: thrust vectoring\'s figures, and a landing'],
    ['Space', 'take the controls; give them back to the crew'],
    ['O', 'skip ahead to orbit, the crew flying'],
    [', .', 'time slower / faster (slower than 1× stops it)'],
    ['Shift-T', 'over the Gulf: the great wave, two minutes from the platform; again: gone'],
    ['Backspace', 'start again, at the start point last chosen'],
    ['H', 'this help'],
  ] },
  { name: 'In your hands', rows: [
    ['W S / ↑ ↓', 'push / pull; S held, right round: a loop'],
    ['A D / ← →', 'roll left / right, for as long as it is held'],
    ['Q E', 'the rudder; on the ground, the nose wheel'],
    ['Shift-F', 'free hands, or calm: calm holds a pitch and a bank, and will not loop, roll over or stall'],
    ['= −, Z X', 'throttle up / down, held (+ too); full, shut'],
    ['G', 'gear up / down'],
    ['B', 'brakes on / off'],
    ['Shift-G', 'the guard, on / off: it does not let you fly into the ground'],
    ['` ~', 'thrust vectoring, on / off: the stick turns the craft on its own thrust'],
  ] },
  { name: 'The crew does it for you', rows: [
    ['T', 'in orbit: the approach, to 300 m off the hub'],
    ['P', 'docks at the hub; docked, lets go'],
    ['Shift-C', 'the autoland: down a glide path into the open Ring; again: another pad, or a wave-off'],
    ['C', 'lands on the Ring\'s flight deck'],
    ['7', 'on the deck: takes off, out of the Ring to the hold point'],
    ['R', 'flies home to KDFW; again, skips the wait for a pass'],
    ['Enter', 'docked: go aboard the Ring and walk; on a pad of the open Ring: down the ladder'],
  ] },
  { name: 'In orbit, by hand', rows: [
    ['1', 'hold the attitude'],
    ['2 3', 'hold the nose the way it goes; the other way (prograde, retrograde)'],
    ['4 5', 'hold the nose on the Ring; on the hub\'s port, turning with it'],
    ['6', 'hover over the Ring\'s deck: W S A D fly against it, let go to hold; = − climb, sink'],
    ['I K', 'small thrusters: ahead, back'],
    ['J L', 'small thrusters: left, right'],
    ['U M', 'small thrusters: up, down'],
  ] },
  { name: 'Looking about', rows: [
    ['drag, wheel', 'look round the craft; nearer, farther'],
    ['V', 'the view: from behind, the cockpit, the Ring, the ground, and by the Ring the wing'],
    ['Shift-V', 'after a landing by the glide path: see it again, by five cameras'],
    ['N', 'the map: orbit, the Ring close up, the ground track (Shift-N: the next)'],
    ['F', 'the Moon through a telescope, and back'],
    ['[', 'the last landing again, from outside'],
    ['8', 'the flight director: when it shows'],
  ] },
  { name: 'A game pad, unless you change it', rows: [
    ['left stick', 'fly; the right one yaws'],
    ['triggers', 'throttle: right up, left down'],
    ['A B X Y', 'crew; view; next hold; gear'],
    ['LB RB', 'time slower; faster'],
    ['Back Start', 'brakes; to orbit'],
    ['the cross', 'small thrusters: ahead, back, left, right'],
  ] },
  { name: 'This page', rows: [
    ['/', 'sticks, throttles, pedals: what does what'],
    ['Y', 'sound off / on'],
    ["'", 'the numbers: a few, or all of them'],
    [']', 'the view alone, every panel put away'],
    ['9', 'graphics: auto, low, medium, high, ultra'],
    ['F2', 'the frame meter: how fast it draws'],
  ] },
];

// The same on a touch screen, by what is under the thumbs and the buttons' names.
export const HELP_TOUCH_PAGES = [
  { name: 'To begin with', rows: [
    ['TOUR', 'the whole loop flown by the crew, with words; any button takes over'],
    ['THE LANDING', 'the hub, the glide path and the pad, flown and told in two and a half minutes'],
    ['START AT', 'twelve places to begin: the runway, the Ring, the mountains, the sea'],
    ['CHALLENGES', 'five things to fly by hand, against a mark; the best of each is kept'],
    ['SHOW', 'the display: thrust vectoring\'s figures over the field, and a landing; the stick takes over'],
    ['OPEN RING', 'the Ring with no roof over its band, or with one: from 8 km off'],
    ['WIND', 'over the open Ring\'s floor: calm, a breeze, fresh, strong'],
    ['CREW', 'take the controls; give them back to the crew'],
    ['TO ORBIT', 'skip ahead to orbit, the crew flying'],
    ['TIME + −', 'time faster / slower (slower than 1× stops it)'],
    ['WAVE', 'over the Gulf: the great wave, two minutes from the platform; again: gone'],
    ['MORE', 'the rest of the buttons; any of them closes it'],
    ['RESTART', 'start again, at the start point last chosen'],
  ] },
  { name: 'In your hands', rows: [
    ['the stick', 'left thumb: down lifts the nose, to a side banks'],
    ['THR', 'right thumb: the throttle, slid up and down'],
    ['GEAR', 'gear up / down'],
    ['BRAKES', 'brakes on / off'],
    ['GUARD', 'the guard, on / off: it does not let you fly into the ground'],
    ['HOLD', 'what the craft holds to by itself, in turn: attitude, prograde, retrograde, the Ring, the hub\'s port, the deck (hover)'],
    ['TV', 'thrust vectoring, on / off: the stick turns the craft on its own thrust'],
    ['FREE', 'free hands, on / off: loops, rolls and stalls; off, the stick holds a pitch and a bank'],
    ['YAW', 'with TV: slide it to swing the nose flat, or to turn on the spot'],
  ] },
  { name: 'The crew does it for you', rows: [
    ['APPROACH', 'in orbit: to 300 m off the hub'],
    ['DOCK', 'docks at the hub; docked, lets go'],
    ['AUTOLAND', 'down a glide path into the open Ring; again: another pad, or a wave-off'],
    ['LAND DECK', 'lands on the Ring\'s flight deck'],
    ['TAKE OFF', 'on the deck: takes off, to the hub'],
    ['RETURN', 'flies home to KDFW; again, skips the wait for a pass'],
    ['WALK', 'docked: go aboard the Ring and walk; on a pad of the open Ring: down the ladder'],
  ] },
  { name: 'Looking about, and this page', rows: [
    ['drag', 'look round the craft'],
    ['VIEW', 'from behind, from the cockpit, from the Ring'],
    ['REPLAY', 'on the score, after a landing by the glide path: see it again, by five cameras'],
    ['MAP', 'the orbit, the Ring close up, the ground track'],
    ['REPLAY', 'the last landing or docking again, from outside'],
    ['SOUND', 'off / on'],
    ['STICKS', 'a game pad or a stick: what is connected, and what does what'],
    ['CLEAR VIEW', 'every panel put away; a tap on the view brings them back'],
    ['GFX', 'graphics: auto, low, medium, high, ultra'],
  ] },
];
export const HELP = HELP_PAGES.flatMap((p) => p.rows), HELP_TOUCH = HELP_TOUCH_PAGES.flatMap((p) => p.rows);

// The help as the page shows it: under a line of its own (words), pages of keys, each key in its cap, and what they do.
// pages: as above, or one page's rows alone (the walk's).
const CAPS = new Set(['Space', 'Enter', 'Esc', 'Shift', 'Shift-C', 'Backspace', 'LB', 'RB', 'Back', 'Start']);
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function caps(keys) {
  const bare = (k) => (k.length > 1 ? k.replace(/,$/, '') : k), each = keys.split(/\s+/);
  if (each.length < 2 || !each.every((k) => bare(k).length === 1 || CAPS.has(bare(k)))) return keys ? `<kbd>${esc(keys)}</kbd>` : '';
  return each.map((k) => (k === '/' ? '<i>or</i>' : `<kbd>${esc(bare(k))}</kbd>`)).join('');
}
export function helpHtml(pages, title = 'CONTROLS', words = '') {
  const all = Array.isArray(pages[0]) ? [{ name: '', rows: pages }] : pages;
  const page = (p) => `<section>${p.name ? `<h3>${esc(p.name)}</h3>` : ''}<dl>${p.rows.map(([k, v]) => `<dt>${caps(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>`;
  return `<div class="top"><h2>${esc(title)}</h2><p>${esc(words)}</p></div><div class="pages${all.length === 1 ? ' one' : ''}">${all.map(page).join('')}</div>`;
}

// The command keys (key()'s map) by the physical key, for when Shift, held for + (the throttle's key with Shift on
// some layouts) or from habit, makes them another character: Shift-. is >, Shift-1 is !.
const SHIFTED = {
  Comma: ',', Period: '.', Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5', Digit6: '6', Digit8: '8', Digit9: '9',
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Input {
  constructor(target) {
    this.held = new Set();
    this.commands = [];
    this.hands = { pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 0, tz: 0, gear: true, brake: 1 };
    this.touch = { pitch: 0, roll: 0, active: false };
    this.touchYaw = 0;   // the yaw strip's (tv-yaw.js), -1 to 1
    this.look = { az: 0, el: 0.2, dist: 70, dragging: false };
    this.pads = new Pads(load(() => window.localStorage));
    this.padsRefused = false;   // the page's host may forbid it to read them
    this.stick = { pitch: 0, roll: 0, yaw: 0, lookX: 0, lookY: 0 };   // a flight stick's own, for the walk
    this.given = [];            // the commands the sticks' buttons gave in the last frame
    this.throttleBy = null;     // who moved the throttle last: 'keys', the 'screen', a 'lever', or null, something else that set it
    this.throttleHeld = false;
    this.glance = { x: 0, y: 0, az: 0, el: 0, way: 1 };
    window.addEventListener('keydown', (e) => this.key(e, true));
    window.addEventListener('keyup', (e) => this.key(e, false));
    window.addEventListener('blur', () => this.held.clear());
    target.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || e.isPrimary) {
        this.look.dragging = true;
        this.look.x = e.clientX;
        this.look.y = e.clientY;
        target.setPointerCapture(e.pointerId);
      }
    });
    target.addEventListener('pointermove', (e) => {
      if (!this.look.dragging) return;
      this.look.az -= (e.clientX - this.look.x) * 0.005;
      this.look.el = clamp(this.look.el + (e.clientY - this.look.y) * 0.004, -1.2, 1.4);
      this.look.x = e.clientX;
      this.look.y = e.clientY;
    });
    target.addEventListener('pointerup', () => { this.look.dragging = false; });
    target.addEventListener('wheel', (e) => {
      this.look.dist = clamp(this.look.dist * Math.exp(e.deltaY * 0.001), 25, 4000);
      e.preventDefault();
    }, { passive: false });
  }

  key(e, down) {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    // a button with the keyboard's focus (reached by Tab) takes Enter and Space itself, as a click; a button
    // clicked by a mouse or a finger keeps no focus (hud.js), so for them these stay the page's keys
    if (down && e.target && e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (down && !e.repeat) {
      const map = {
        ' ': 'crew', g: 'gear', b: 'brake', v: 'view', h: 'help', t: 'approach', o: 'orbit', ',': 'slower', '.': 'faster',
        1: 'sas0', 2: 'sas1', 3: 'sas2', 4: 'sas3', 5: 'sas4', 6: 'sas5', 7: 'takeoff', c: 'deck', z: 'full', x: 'cut', Backspace: 'reset', p: 'dock', r: 'return', Enter: 'walk',
        f: 'moon', 9: 'quality', 8: 'fd', '`': 'tv', '~': 'tv', '\\': 'scenes', '/': 'pads', '?': 'pads', ']': 'clear', "'": 'numbers',
      };
      const c = e.shiftKey && k === 'c' ? 'autoland' : e.shiftKey && k === 'v' ? 'film' : e.shiftKey && k === 'g' ? 'guard' : e.shiftKey && k === 'f' ? 'hands' : e.shiftKey && k === 't' ? 'wave' : map[k] ?? (e.code === 'Backquote' ? 'tv' : e.shiftKey && SHIFTED[e.code] ? map[SHIFTED[e.code]] : undefined);   // Shift held, for + or from habit
      if (c !== undefined) this.commands.push(c);
    }
    if (down) this.held.add(k);
    else this.held.delete(k);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', '/', "'"].includes(k)) e.preventDefault();   // / and ' open a browser's find
  }

  // The screen's controls: a stick under the left thumb, a throttle under the right, buttons.
  bindTouch(stick, knob, throttle, fill, buttons) {
    const centre = () => { const r = stick.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; };
    const move = (e) => {
      const [cx, cy, r] = centre();
      const dx = clamp((e.clientX - cx) / r, -1, 1), dy = clamp((e.clientY - cy) / r, -1, 1);
      this.touch = { roll: dx, pitch: dy, active: true };
      knob.style.transform = `translate(${dx * r * 0.6}px, ${dy * r * 0.6}px)`;
    };
    stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); });
    stick.addEventListener('pointermove', (e) => { if (this.touch.active) move(e); });
    const release = () => { this.touch = { pitch: 0, roll: 0, active: false }; knob.style.transform = ''; };
    stick.addEventListener('pointerup', release);
    stick.addEventListener('pointercancel', release);
    const setThrottle = (e) => {
      const r = throttle.getBoundingClientRect();
      this.hands.throttle = clamp(1 - (e.clientY - r.top) / r.height, 0, 1);
      this.throttleOnScreen = true;
      this.commands.push('hand-throttle');
    };
    throttle.addEventListener('pointerdown', (e) => { throttle.setPointerCapture(e.pointerId); this.throttleDrag = true; setThrottle(e); e.stopPropagation(); });
    throttle.addEventListener('pointermove', (e) => { if (this.throttleDrag) setThrottle(e); });
    for (const end of ['pointerup', 'pointercancel']) throttle.addEventListener(end, () => { this.throttleDrag = false; });
    for (const b of buttons) b.addEventListener('click', (e) => { this.commands.push(b.dataset.cmd); e.stopPropagation(); });
    this.throttleFill = fill;
  }

  // Once a frame: the controls for the core, and the commands since the last frame.
  poll(dt) {
    const h = this.held, on = (...keys) => keys.some((k) => h.has(k));
    let pitch = (on('s', 'ArrowDown') ? 1 : 0) - (on('w', 'ArrowUp') ? 1 : 0);
    let roll = (on('d', 'ArrowRight') ? 1 : 0) - (on('a', 'ArrowLeft') ? 1 : 0);
    let yaw = (on('e') ? 1 : 0) - (on('q') ? 1 : 0);
    let tx = (on('i') ? 1 : 0) - (on('k') ? 1 : 0), ty = (on('l') ? 1 : 0) - (on('j') ? 1 : 0), tz = (on('m') ? 1 : 0) - (on('u') ? 1 : 0);
    // the throttle: = and − (Shift turns = into +; the keypad's + and − are the same keys), held, as the stick is.
    // Not Shift or Ctrl, as it once was: Ctrl held with the flying keys gives the browser Ctrl-W, which closes the
    // tab whatever a page asks, and Shift alone with no Ctrl to pair it would be half a throttle (2026-11-21).
    let throttleRate = (on('=', '+') ? 0.6 : 0) - (on('-') ? 0.6 : 0);
    if (this.touch.active) { pitch += this.touch.pitch; roll += this.touch.roll; }
    let list = [];
    try { list = navigator.getGamepads ? navigator.getGamepads() : []; this.padsRefused = false; } catch { this.padsRefused = true; }   // a frame may refuse gamepads
    const c = this.hands;
    // the throttle set by another hand since the last frame, a key's (Z, X), the screen's, a crew's handing over: the lever lets go
    if (this.throttleWas !== undefined && c.throttle !== this.throttleWas) { this.pads.letGo(); this.throttleBy = this.throttleOnScreen ? 'screen' : null; }
    this.throttleOnScreen = false;
    const p = this.pads.read(list, dt);
    pitch += p.pitch; roll += p.roll; yaw += p.yaw + this.touchYaw; tx += p.tx; ty += p.ty; tz += p.tz;
    throttleRate += p.rate;
    this.commands.push(...p.commands);
    this.given = p.commands;
    this.stick = p.stick;
    c.pitch = clamp(pitch, -1, 1);
    c.roll = clamp(roll, -1, 1);
    c.yaw = clamp(yaw, -1, 1);
    c.tx = clamp(tx, -1, 1);
    c.ty = clamp(ty, -1, 1);
    c.tz = clamp(tz, -1, 1);
    // a key held on the throttle has it, whatever the lever does meanwhile; else the lever, once moved, is where it is
    if (throttleRate !== 0) {
      this.pads.letGo();
      c.throttle = clamp(c.throttle + throttleRate * dt, 0, 1);
      this.throttleBy = 'keys';
    } else if (p.lever) {
      c.throttle = p.lever.at;
      this.throttleBy = 'lever';
      if (p.took) this.commands.push('hand-throttle');
    }
    this.throttleWas = c.throttle;
    this.throttleHeld = throttleRate !== 0 || Boolean(this.throttleDrag);   // a hand on it now: ring-fly.js, leverBack
    if (p.moving > 0.5 && !this.flown) this.commands.push('hand-throttle');   // a hand on the stick: the tour ends, as on the keys
    this.flown = p.moving > 0.2 && (this.flown || p.moving > 0.5);
    // the toes brake while they press, and let the brakes go with them, the parking brake too, as an airliner's do
    if (p.brake !== null) c.brake = p.brake;
    else if (p.released) c.brake = 0;
    this.lookAbout(p.lookX, p.lookY, dt);
    if (this.throttleFill) this.throttleFill.style.height = `${(c.throttle * 100).toFixed(0)}%`;
    const commands = this.commands;
    this.commands = [];
    return commands;
  }

  // The hat turns the eye while it is held, 100 degrees to a side, and lets it come back: added to where the drag has it, so
  // both work at once. glance.way is -1 in the cockpit, whose eye turns the other way about for the same drag (main.js).
  lookAbout(x, y, dt) {
    const g = this.glance, look = this.look, k = 1 - Math.exp(-dt / 0.09);
    if (g.az !== 0 && look.az === 0) g.az = 0;   // the view set straight meanwhile (VIEW, a start again)
    const az = g.az + (x * 1.75 * g.way - g.az) * k, el = g.el + (-y * 0.6 - g.el) * k;
    const settle = (v, to) => (to === 0 && Math.abs(v) < 1e-4 ? 0 : v);
    const azTo = settle(az, x), elTo = settle(el, y);
    look.az += azTo - g.az;
    look.el += elTo - g.el;
    g.az = azTo;
    g.el = elTo;
  }
}
