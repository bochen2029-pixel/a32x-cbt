// pads.js — sticks, throttles, pedals and game pads, without a browser: what each device is taken for before anyone says,
// what each of its axes and buttons does, and what all of them together ask of the craft. input.js gives it what the
// browser lists each frame and adds the keys and the screen; pads-view.js is the page to see and change it on.
//
// A browser lists a flight stick, a throttle and a pair of pedals as three "gamepads", each a row of axes, -1 to 1, and of
// buttons, with no word of which is which. The rows differ from one browser and system to another for the same device, so
// what is learnt of one is kept by the very name the browser gives it. Until something is bound the device is guessed at:
// from its name, from how many axes it has, and then from how they behave in the hand: a twist springs back to its middle,
// a lever stays where it is left. Nobody here has any of these devices: the guesses are from the layouts browsers are
// written to give, tried on made-up ones (pads.test.mjs), and the page says what was guessed and how to change it. MIT.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---- what can be bound ---------------------------------------------------------------------------------------------

// What an axis can do. place: it is a place, 0 to 1, as a lever's or a brake pedal's, not a way either side of a middle.
// ask: what to do with the thing itself to bind it, which also says which way is which: the way asked for is +.
// + is the nose up, the right wing down, the nose right, more thrust, more brake, and for the small thrusters ahead, right
// and down, as orbit_core.h has them.
export const AXES = {
  roll: { label: 'Bank', ask: 'Push the stick to the right, and let go' },
  pitch: { label: 'Pitch', ask: 'Pull the stick back, and let go' },
  yaw: { label: 'Yaw', ask: 'Twist it to the right, or push the right pedal, and let go' },
  throttle: { label: 'Throttle', place: true, ask: 'Pull the throttle right back, then push it all the way forward' },
  toe: { label: 'Wheel brake', place: true, ask: 'Press a brake pedal right down' },
  lookX: { label: 'Look left, right', ask: 'Push the thing you look with to the right, and let go' },
  lookY: { label: 'Look up, down', ask: 'Push the thing you look with up, and let go' },
  tx: { label: 'Thrusters ahead, back', ask: 'Push it ahead, and let go' },
  ty: { label: 'Thrusters left, right', ask: 'Push it to the right, and let go' },
  tz: { label: 'Thrusters up, down', ask: 'Push it down, and let go' },
};

// What a button can do: the page's commands, given once as it goes down; and what it does while it is held.
export const PRESSES = {
  crew: 'Crew on, off',
  gear: 'Gear',
  brake: 'Brakes',
  view: 'View',
  tv: 'Thrust vectoring',
  'sas-next': 'Next hold',
  sas0: 'Hold attitude', sas1: 'Hold prograde', sas2: 'Hold retrograde', sas3: 'Hold the Ring', sas4: 'Hold the port', sas5: 'Hold the deck',
  orbit: 'To orbit', approach: 'Approach', dock: 'Dock, let go', deck: 'Land on the deck', autoland: 'Autoland',
  takeoff: 'Take off', return: 'Fly home', walk: 'Go aboard, walk',
  full: 'Full throttle', cut: 'Throttle shut',
  slower: 'Time slower', faster: 'Time faster',
  fd: 'Flight director', map: 'Map', moon: 'Telescope', scenes: 'Start at', reset: 'Start again', help: 'Help',
};
export const HOLDS = {
  'throttle+': 'Throttle up, held', 'throttle-': 'Throttle down, held',
  'yaw-': 'Yaw left, held', 'yaw+': 'Yaw right, held',
  'tx+': 'Thrusters ahead, held', 'tx-': 'Thrusters back, held', 'ty-': 'Thrusters left, held', 'ty+': 'Thrusters right, held', 'tz-': 'Thrusters up, held', 'tz+': 'Thrusters down, held',
  'lookX-': 'Look left, held', 'lookX+': 'Look right, held', 'lookY+': 'Look up, held', 'lookY-': 'Look down, held',
  'brake+': 'Wheel brakes, held',
};
export const HATS = { look: 'Look about', thrusters: 'The small thrusters: left, right, up, down', none: 'Nothing' };
export const labelOf = (does) => (AXES[does] && AXES[does].label) || PRESSES[does] || HOLDS[does] || '';

// ---- an axis, and what is made of it -------------------------------------------------------------------------------

// As a binding starts. lo, mid, hi: the raw readings at its two ends and its middle; flip: the way that is + is the way the
// reading falls; dead: how much of the way from the middle does nothing; curve: 0 a straight line, 1 a cube, gentle near
// the middle and the same at the ends; and for a place, idle: how much of the bottom is the detent, where it is shut.
export const DEFAULTS = { lo: -1, mid: 0, hi: 1, flip: false, dead: 0.06, curve: 0.3, idle: 0.05 };
const TOP = 0.98;   // a place this far up is all the way

// An axis that springs back: its reading to -1..1, nothing within the dead zone and growing from nothing at its edge.
export function shape(raw, axis = {}) {
  const a = { ...DEFAULTS, ...axis };
  if (!Number.isFinite(raw)) return 0;
  const half = raw >= a.mid ? a.hi - a.mid : a.mid - a.lo;
  let x = half > 1e-6 ? clamp((raw - a.mid) / half, -1, 1) : 0;
  if (a.flip) x = -x;
  const m = Math.abs(x);
  if (m <= a.dead) return 0;
  const k = Math.min(1, (m - a.dead) / Math.max(1e-6, 0.99 - a.dead));   // the last hundredth is the stop's
  return Math.sign(x) * ((1 - a.curve) * k + a.curve * k * k * k);
}

// A lever's or a pedal's: its reading to 0..1, exactly 0 in the detent at the bottom and exactly 1 at the top.
export function place(raw, axis = {}) {
  const a = { ...DEFAULTS, ...axis };
  if (!Number.isFinite(raw) || Math.abs(a.hi - a.lo) < 1e-6) return 0;
  let x = clamp((raw - a.lo) / (a.hi - a.lo), 0, 1);
  if (a.flip) x = 1 - x;
  return x <= a.idle ? 0 : x >= TOP ? 1 : (x - a.idle) / (TOP - a.idle);
}

// A hat, where a browser gives it as one axis: eight steps round from up, clockwise, -1 to 1 by sevenths, and past 1 let
// go. [right, up], each -1, 0 or 1; null for a reading that is none of them.
export function hatOf(raw) {
  if (!Number.isFinite(raw)) return null;
  if (raw > 1.01 || raw < -1.01) return [0, 0];
  const k = ((raw + 1) * 7) / 2, n = Math.round(k);
  return Math.abs(k - n) > 0.12 ? null : [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]][n];
}

// ---- the guess -----------------------------------------------------------------------------------------------------

// What a device is, from its name and its rows: a name as people have it, and its kind.
export function nameOf(id) {
  const s = String(id || '').replace(/\s*\((?:[^()]*\b(?:vendor|standard)\b[^()]*)\)\s*/gi, ' ').replace(/^[0-9a-f]{3,4}-[0-9a-f]{3,4}-/i, '').replace(/\s+/g, ' ').trim();
  return s || 'A game controller';
}
export function kindOf(pad) {
  if (pad.mapping === 'standard') return 'pad';
  const n = String(pad.id || '').toLowerCase();
  if (/pedal|rudder/.test(n)) return 'pedals';
  if (/throttle|quadrant|lever/.test(n) && !/stick/.test(n)) return 'throttle';
  if ((pad.axes || []).length < 2) return 'buttons';
  return 'stick';
}
export const KINDS = { pad: 'a game pad', stick: 'a stick', throttle: 'a throttle', pedals: 'pedals', buttons: 'buttons alone' };

// Some browsers give every device ten places in one order (across, fore and aft, z, three turns, a slider, a dial, a wheel,
// the hat), those it has not standing at nought; others give only what the device has, in the same order, and a hat as two
// axes at the end.
const axis = (does, more = {}) => ({ does, ...more });
export function guess(pad) {
  const kind = kindOf(pad), n = (pad.axes || []).length, wide = n >= 9;
  const p = { kind, axes: {}, buttons: {}, hats: {} };
  if (kind === 'pad') {
    // the layout every browser gives a game pad: the page's since the first build
    p.axes = { 0: axis('roll', { dead: 0.12 }), 1: axis('pitch', { dead: 0.12 }), 2: axis('yaw', { dead: 0.12 }) };
    p.buttons = { 0: 'crew', 1: 'view', 2: 'sas-next', 3: 'gear', 4: 'slower', 5: 'faster', 6: 'throttle-', 7: 'throttle+', 8: 'brake', 9: 'orbit', 12: 'tx+', 13: 'tx-', 14: 'ty-', 15: 'ty+' };
    return p;
  }
  if (kind === 'pedals') {
    p.axes = n >= 3 ? { [wide ? 5 : 2]: axis('yaw', { dead: 0.04 }), 0: axis('toe'), 1: axis('toe') } : { 0: axis('yaw', { dead: 0.04 }) };
    return p;
  }
  if (kind === 'throttle') {
    p.axes = { [n >= 3 ? 2 : 0]: axis('throttle', { flip: true }) };
    p.buttons = { 0: 'tv', 1: 'gear', 2: 'brake', 3: 'slower', 4: 'faster' };
  } else if (kind === 'stick') {
    p.axes = { 0: axis('roll'), 1: axis('pitch') };
    if (wide) { p.axes[5] = axis('yaw', { dead: 0.1 }); p.axes[6] = axis('throttle', { flip: true }); }
    else if (n === 3) p.axes[2] = axis('throttle', { flip: true });
    else if (n >= 4) { p.axes[2] = axis('yaw', { dead: 0.1 }); p.axes[3] = axis('throttle', { flip: true }); }
    p.buttons = { 0: 'brake', 1: 'crew', 2: 'view', 3: 'gear', 4: 'sas-next', 5: 'tv' };
  } else p.buttons = { 0: 'crew', 1: 'gear', 2: 'brake', 3: 'view' };
  if (wide && n >= 10) p.hats = { 9: 'look' };
  else if (!wide && n >= 6 && kind === 'stick') p.hats = { '4,5': 'look' };
  return p;
}

// ---- how an axis behaves in the hand --------------------------------------------------------------------------------

// Kept for each axis: the ends of its travel so far, where it was last still and for how long, whether it has ever stood at
// its middle, and how often it has been pushed well over and come back there.
const STILL = 0.02, WELL_OVER = 0.45, HOME = 0.1;
const watch = (v) => ({ v, from: v, lo: v, hi: v, at: v, still: 0, over: false, back: 0, home: Math.abs(v) < HOME });
function look(w, v, dt) {
  w.lo = Math.min(w.lo, v);
  w.hi = Math.max(w.hi, v);
  if (Math.abs(v - w.at) > STILL) { w.at = v; w.still = 0; } else w.still += dt;
  if (Math.abs(v) > WELL_OVER) w.over = true;
  if (Math.abs(v) < HOME && w.still >= 0.1) { w.home = true; if (w.over) { w.over = false; w.back++; } }
  w.v = v;
}
const moved = (w) => w.hi - w.lo > 0.25;
// Whether an axis stays where it is put. One that has never stood at its middle and is moved; one left still well off it:
// on a throttle at once, but on a stick or pedals, where a foot may be holding it there, only after longer than a hand holds
// anything still to a fiftieth, and at its stop, against which anyone can, longer again.
function isLever(w, kind) {
  const off = Math.abs(w.v), travel = w.hi - w.lo;
  if (off < 0.25) return false;
  if (!w.home && travel > 0.1) return true;
  if (kind === 'throttle') return travel > 0.5 && w.still >= 0.5;
  return travel > 0.3 && w.still >= (off < 0.93 ? 4 : 10);
}
const springs = (w) => w.back >= 2;

// A guess set right by what the hand has shown: where the axis guessed for the throttle has never moved and another has
// been moved and left, that is the lever; where the one guessed for yaw stands off its middle, it is no twist, and one that
// has twice sprung back is. Tells whether it changed.
export function reconsider(profile, seen) {
  if (!profile.guessed || profile.kind === 'pad') return false;
  const by = (does) => Object.keys(profile.axes).find((k) => profile.axes[k].does === does);
  const taken = (i) => profile.axes[i] && !['throttle', 'yaw'].includes(profile.axes[i].does);
  const hat = new Set(Object.keys(profile.hats).flatMap((k) => k.split(',')));
  let changed = false;
  const t = by('throttle'), y = by('yaw');
  if (y !== undefined && seen[y] && isLever(seen[y], profile.kind)) { delete profile.axes[y]; changed = true; }
  const free = seen.map((w, i) => i).filter((i) => !taken(i) && !hat.has(String(i)));
  if (profile.kind !== 'pedals' && (t === undefined || !moved(seen[t] || watch(0)))) {
    const i = free.find((k) => String(k) !== t && isLever(seen[k], profile.kind));
    if (i !== undefined) { if (t !== undefined) delete profile.axes[t]; profile.axes[i] = axis('throttle', { flip: true }); changed = true; }
  }
  if (profile.kind !== 'throttle' && (by('yaw') === undefined || !moved(seen[by('yaw')]))) {
    const i = free.find((k) => String(k) !== by('yaw') && !profile.axes[k] && springs(seen[k]));
    if (i !== undefined) { if (by('yaw') !== undefined) delete profile.axes[by('yaw')]; profile.axes[i] = axis('yaw', { dead: 0.1 }); changed = true; }
  }
  return changed;
}

// ---- all of them together ------------------------------------------------------------------------------------------

const IDLE = { pitch: 0, roll: 0, yaw: 0, tx: 0, ty: 0, tz: 0, lookX: 0, lookY: 0, rate: 0, lever: null, took: false, brake: null, released: false, moving: 0 };
const TAKES = 0.03;         // of a lever's travel: moved this far from where it stood, it takes the throttle
const RATE = 0.8;           // a second: the throttle by a trigger or a held button, its whole range
const DOWN = 0.5;           // a button's value past which it is down, where it has no better word

export class Pads {
  // saved: what was bound before, by device (load)
  constructor(saved = {}) {
    this.saved = saved;
    this.devices = [];      // those here now, in the browser's order
    this.notes = [];        // what to say: { text, key }
    this.leverHas = null;   // the lever that has the throttle: `${key}:${axis}`
    this.quiet = false;     // while something is being bound: everything is read and nothing asked of the craft
  }

  // The devices as the browser lists them now. Those gone are let go of, with a word; those new are given what was bound to
  // them, or a guess.
  list(pads) {
    const here = [], count = {};
    for (const pad of pads || []) {
      if (!pad || pad.connected === false || (!(pad.axes || []).length && !(pad.buttons || []).length)) continue;
      const id = String(pad.id || ''), n = (count[id] = (count[id] || 0) + 1);
      here.push({ pad, key: n > 1 ? `${id} #${n}` : id, id });   // two alike are told apart by their order
    }
    for (const d of this.devices) {
      if (here.some((h) => h.key === d.key)) continue;
      this.notes.push({ key: d.key, gone: true, text: `${d.name} is gone: ${this.devices.length > 1 ? 'the rest' : 'the keys'} fly on, the throttle where it was` });
      if (this.leverHas && this.leverHas.startsWith(`${d.key}:`)) this.leverHas = null;
    }
    const was = this.devices;
    this.devices = here.map(({ pad, key, id }) => was.find((d) => d.key === key) || this.meet(pad, key, id));
    this.devices.forEach((d, i) => { d.pad = here[i].pad; });
    return this.devices;
  }

  meet(pad, key, id) {
    const saved = this.saved[key] || this.saved[id], axes = pad.axes || [];
    const profile = saved ? copy(saved) : { ...guess(pad), guessed: true };
    const d = {
      key, id, name: nameOf(id), kind: profile.kind || kindOf(pad), profile, pad, met: true,
      seen: axes.map((v) => watch(Number.isFinite(v) ? v : 0)), was: (pad.buttons || []).map(down), levers: {},
    };
    this.notes.push({ key, text: saved ? `${d.name}, as you bound it` : `${d.name}: ${guessWords(d)}` });
    return d;
  }

  // One frame: what they ask together. dt in seconds. lever: { at, name } when a lever has the throttle, or has just taken it
  // (took); rate: how the held buttons move it, 1/s; commands: the buttons gone down; brake: the pedals', 0 to 1, null
  // with none pressed or just let go (released); moving: how far over the stick is; stick: what a flight stick asks apart
  // from any game pad, for the walk, which reads those itself.
  read(pads, dt) {
    const out = { ...IDLE, commands: [], stick: { pitch: 0, roll: 0, yaw: 0, lookX: 0, lookY: 0 } };
    let brake = 0, hasBrake = false;
    for (const d of this.list(pads)) {
      const { pad, profile } = d, axes = pad.axes || [], buttons = pad.buttons || [];
      axes.forEach((v, i) => look(d.seen[i] || (d.seen[i] = watch(v)), Number.isFinite(v) ? v : 0, dt));
      if (reconsider(profile, d.seen)) this.notes.push({ key: d.key, text: `${d.name}: ${guessWords(d)}` });
      for (const [k, a] of Object.entries(profile.axes)) {
        const v = axes[k];
        if (v === undefined) continue;
        if (a.does === 'throttle') { this.lever(d, k, a, v, out); continue; }
        if (a.does === 'toe') {
          // a pedal not yet moved says nothing: some rest at one end, and read their middle until first pressed
          if (!moved(d.seen[k])) continue;
          hasBrake = true;
          brake = Math.max(brake, place(v, pedal(a, d.seen[k])));
          continue;
        }
        if (profile.guessed && a.does === 'yaw' && !d.seen[k].home) continue;   // a guess that has never stood at its middle may be a lever
        const x = shape(v, a);
        out[a.does] += x;
        if (d.kind !== 'pad' && a.does in out.stick) out.stick[a.does] += x;
        if (['pitch', 'roll', 'yaw'].includes(a.does)) out.moving = Math.max(out.moving, Math.abs(x));
      }
      for (const [k, does] of Object.entries(profile.hats)) {
        const h = k.includes(',') ? pair(k, axes) : hatOf(axes[k]);
        if (!h) continue;
        if (does === 'look') { out.lookX += h[0]; out.lookY += h[1]; if (d.kind !== 'pad') { out.stick.lookX += h[0]; out.stick.lookY += h[1]; } }
        if (does === 'thrusters') { out.ty += h[0]; out.tz -= h[1]; }
      }
      buttons.forEach((b, i) => {
        const on = down(b), does = profile.buttons[i];
        if (does && HOLDS[does]) this.hold(does, typeof b === 'object' && b.value > 0 ? b.value : on ? 1 : 0, out);
        else if (does && on && !d.was[i]) out.commands.push(does);
        d.was[i] = on;
      });
    }
    if (out.held) { hasBrake = true; brake = Math.max(brake, out.held); }
    if (hasBrake) {
      if (brake > 0.02) { out.brake = brake; this.braking = true; } else if (this.braking) { out.released = true; this.braking = false; }
    }
    for (const k of ['pitch', 'roll', 'yaw', 'tx', 'ty', 'tz', 'lookX', 'lookY']) out[k] = clamp(out[k], -1, 1);
    for (const k of Object.keys(out.stick)) out.stick[k] = clamp(out.stick[k], -1, 1);
    return this.quiet ? { ...IDLE, commands: [], stick: { pitch: 0, roll: 0, yaw: 0, lookX: 0, lookY: 0 } } : out;
  }

  // The throttle's lever is a place: once it is moved it has the throttle, which is then where it is; let go of (letGo), it
  // waits until it is moved again. Which of two has it: the one moved last.
  lever(d, k, a, raw, out) {
    const id = `${d.key}:${k}`, at = place(raw, a), l = d.levers[k] || (d.levers[k] = { raw });
    const span = Math.abs(({ ...DEFAULTS, ...a }).hi - ({ ...DEFAULTS, ...a }).lo) || 2;
    if (this.leverHas !== id && Math.abs(raw - l.raw) > TAKES * span) { this.leverHas = id; if (!this.quiet) out.took = true; }
    if (this.leverHas === id) { l.raw = raw; l.had = true; out.lever = { at, name: d.name }; }
    l.at = at;
  }

  // Something else has set the throttle: a key, the screen, the crew handing over.
  letGo() { this.leverHas = null; }

  // A knock or a hum (rumble.js) for every device that has motors and has not been told to keep still. A browser or a frame that
  // refuses it is no fault: the pad keeps still.
  shake({ strong, weak, s }) {
    for (const d of this.devices) {
      if (d.profile.still || !motorsOf(d.pad)) continue;
      try {
        const a = d.pad.vibrationActuator, done = a && a.playEffect ? a.playEffect('dual-rumble', { startDelay: 0, duration: Math.round(s * 1000), strongMagnitude: strong, weakMagnitude: weak })
          : d.pad.hapticActuators[0].pulse(Math.max(strong, weak), Math.round(s * 1000));
        if (done && done.catch) done.catch(() => {});
      } catch { /* no motors after all */ }
    }
  }

  hold(does, value, out) {
    const what = does.slice(0, -1), way = does.endsWith('-') ? -1 : 1;
    if (what === 'throttle') out.rate += way * RATE * value;
    else if (what === 'brake') out.held = Math.max(out.held || 0, value);
    else out[what] += way * value;
  }

  // Where a lever stands that has had the throttle and given it up, for the display: { at, name }, or null.
  waiting() {
    for (const d of this.devices) for (const [k, l] of Object.entries(d.levers)) if (this.leverHas !== `${d.key}:${k}` && d.profile.axes[k] && l.had) return { at: l.at, name: d.name };
    return null;
  }

  // ---- binding -----------------------------------------------------------------------------------------------------

  // Changes a device's profile and makes it the person's own; returns it.
  change(key, fn) {
    const d = this.devices.find((x) => x.key === key);
    if (!d) return null;
    fn(d.profile, d);
    delete d.profile.guessed;
    d.profile.name = d.name;
    this.saved[key] = copy(d.profile);
    return d;
  }

  // Back to the guess, as if it had never been seen.
  forget(key) {
    delete this.saved[key];
    const d = this.devices.find((x) => x.key === key);
    if (d) { d.profile = { ...guess(d.pad), guessed: true }; d.seen = (d.pad.axes || []).map((v) => watch(v)); d.levers = {}; }
    return d;
  }

  // Bind what a person has just moved or pressed (a Finder's find) to something it can do.
  bind(does, find) {
    return this.change(find.key, (p) => {
      if (find.button !== undefined) {
        for (const [k, was] of Object.entries(p.buttons)) if (was === does && !HOLDS[does]) delete p.buttons[k];
        p.buttons[find.button] = does;
      } else if (find.hat !== undefined) p.hats[find.hat] = does;
      else {
        if (does !== 'toe') for (const [k, a] of Object.entries(p.axes)) if (a.does === does) delete p.axes[k];
        for (const k of Object.keys(p.hats)) if (k.split(',').includes(String(find.axis))) delete p.hats[k];
        p.axes[find.axis] = axis(does, find.range);
      }
    });
  }
}

export const motorsOf = (pad) => !!(pad && ((pad.vibrationActuator && pad.vibrationActuator.playEffect) || (pad.hapticActuators && pad.hapticActuators[0] && pad.hapticActuators[0].pulse)));
const down = (b) => (typeof b === 'object' && b ? !!b.pressed || b.value > DOWN : b > DOWN);
const pair = (k, axes) => { const [x, y] = k.split(',').map(Number); return [Math.sign(Math.round(axes[x] || 0)), -Math.sign(Math.round(axes[y] || 0))]; };
export const copy = (o) => JSON.parse(JSON.stringify(o));

// A brake pedal guessed at rests at whichever end it was found at: that end is off, whatever the browser's way round.
function pedal(a, w) { return a.rest !== undefined ? a : { ...a, idle: 0.1, flip: w.from > 0.5 }; }

// What a device is taken for, in words: "a stick, by its name and its axes. Pitch and bank, yaw by its twist (axis 6), ..."
export function guessWords(d) {
  const p = d.profile, at = (does) => Object.keys(p.axes).filter((k) => p.axes[k].does === does).map((k) => Number(k) + 1);
  if (d.kind === 'pad') return 'taken for a game pad: the left stick flies, the triggers are the throttle';
  const bits = [];
  if (at('pitch').length) bits.push('it flies');
  if (at('yaw').length) bits.push(d.kind === 'pedals' ? 'they yaw' : `axis ${at('yaw')[0]} yaws`);
  if (at('throttle').length) bits.push(`axis ${at('throttle')[0]} is the throttle`);
  if (at('toe').length) bits.push('the toes brake');
  return `taken for ${KINDS[d.kind]}${bits.length ? `: ${bits.join(', ')}` : ''}`;
}

// ---- finding what a person means by moving it ----------------------------------------------------------------------

// Bound by doing: started with the devices as they stand, it is shown them each frame until one thing has clearly been
// moved, or pressed, and says which. For an axis that springs back it takes the way first pushed for +, and its ends from
// how far it went, once it is let go; for a place, + is the end it was last pushed to, and its ends are where it has been.
const FAR = 0.4, CLEAR = 0.15, RESTS = 0.5;   // of an axis, how far is meant and how far is seen; s at rest, at the end asked for last
export class Finder {
  constructor(does, devices) {
    this.does = does;
    this.want = AXES[does] ? (AXES[does].place ? 'place' : 'axis') : HATS[does] ? 'hat' : 'button';
    this.start = new Map(devices.map((d) => [d.key, { axes: [...(d.pad.axes || [])], buttons: (d.pad.buttons || []).map(down) }]));
    this.seen = new Map();
  }

  // The find: { key, axis, range }, { key, button } or { key, hat }, or null as yet; a hat may be found as a button, one of
  // its four. leading: the axis moving most, to show.
  look(devices, dt) {
    let best = null;
    for (const d of devices) {
      const from = this.start.get(d.key), axes = d.pad.axes || [];
      if (!from) { this.start.set(d.key, { axes: [...axes], buttons: (d.pad.buttons || []).map(down) }); continue; }
      const seen = this.seen.get(d.key) || axes.map((v) => ({ lo: v, hi: v, at: v, still: 0, first: 0 }));
      this.seen.set(d.key, seen);
      (d.pad.buttons || []).forEach((b, i) => {
        if (!down(b)) from.buttons[i] = false;   // one held from before must be let go of first
        else if (this.want !== 'axis' && this.want !== 'place' && !from.buttons[i] && !this.found) this.found = { key: d.key, name: d.name, button: i };
      });
      axes.forEach((v, i) => {
        if (!Number.isFinite(v)) return;
        const w = seen[i], start = from.axes[i];
        w.lo = Math.min(w.lo, v); w.hi = Math.max(w.hi, v);
        if (Math.abs(v - w.at) > STILL) { w.at = v; w.still = 0; } else w.still += dt;
        if (!w.first && Math.abs(v - start) > FAR) w.first = Math.sign(v - start);
        // a hat given as one axis stands past 1 when let go, which no other axis does
        const hat = start > 1.01 && v <= 1.01 && hatOf(v);
        if (hat && this.want === 'hat') this.found = this.found || { key: d.key, name: d.name, hat: String(i) };
        // one on two axes goes from nought to the end at once; pushed up, it is the second of the two that moves
        const one = (x) => x === 0 || Math.abs(x) === 1;
        if (this.want === 'hat' && start === 0 && Math.abs(v) === 1 && i > 0 && one(axes[i - 1]) && one(from.axes[i - 1])) this.found = this.found || { key: d.key, name: d.name, hat: `${i - 1},${i}` };
        if (start > 1.01 || v > 1.01) return;
        const travel = w.hi - w.lo;
        if (!best || travel > best.travel) best = { d, i, w, v, start, travel };
      });
    }
    this.leading = best && best.travel > CLEAR ? { key: best.d.key, name: best.d.name, axis: best.i } : null;
    if (this.found) return this.found;
    if (!best || best.travel < FAR) return null;
    const { d, i, w, v, start } = best;
    if (this.want === 'hat') return null;
    if (this.want === 'axis') {
      if (Math.abs(v - start) > 0.12 || w.still < 0.15) return null;   // until it is let go
      // the ends: as far as it went this way, and no less than most sticks go; the middle, where it came back to
      const far = Math.max(Math.abs(w.hi - v), Math.abs(v - w.lo)), reach = far > 0.75 ? far : 1;
      return (this.found = { key: d.key, name: d.name, axis: i, range: { lo: v - reach, mid: v, hi: v + reach, flip: w.first < 0 } });
    }
    if (this.want === 'place') {
      if (w.still < RESTS || best.travel < 0.8) return null;
      const up = v - w.lo > w.hi - v;
      return (this.found = { key: d.key, name: d.name, axis: i, range: { lo: w.lo, hi: w.hi, flip: !up } });
    }
    return null;
  }
}

// ---- kept, and carried as text --------------------------------------------------------------------------------------

export const STORE = 'runway-to-ring.sticks';
const FORM = 'runway-to-ring sticks', VERSION = 1;

// Everything bound, as text to keep or carry to another browser.
export const toText = (saved) => JSON.stringify({ form: FORM, version: VERSION, devices: saved }, null, 1);

// And back: { devices } or { error }, saying what is wrong; it takes nothing it does not know.
export function fromText(text) {
  let o;
  try { o = JSON.parse(text); } catch { return { error: 'That is not text this page wrote: it does not read as one' }; }
  if (!o || typeof o !== 'object' || o.form !== FORM) return { error: 'That is not this page\'s: it has no "runway-to-ring sticks" in it' };
  if (o.version !== VERSION) return { error: `It is of version ${o.version}, and this page reads ${VERSION}` };
  if (!o.devices || typeof o.devices !== 'object' || Array.isArray(o.devices)) return { error: 'It names no devices' };
  const devices = {};
  for (const [key, p] of Object.entries(o.devices)) {
    const bad = wrongWith(p);
    if (bad) return { error: `${nameOf(key)}: ${bad}` };
    devices[key] = { kind: Object.hasOwn(KINDS, p.kind) ? p.kind : 'stick', name: nameOf(key), axes: copy(p.axes || {}), buttons: copy(p.buttons || {}), hats: copy(p.hats || {}), ...(p.still === true ? { still: true } : {}) };
  }
  return { devices };
}

function wrongWith(p) {
  if (!p || typeof p !== 'object') return 'nothing is bound';
  const whole = (k, most) => /^\d{1,3}$/.test(k) && Number(k) < most;
  for (const [k, a] of Object.entries(p.axes || {})) {
    if (!whole(k, 64)) return `there is no axis ${k}`;
    if (!a || !Object.hasOwn(AXES, a.does)) return `axis ${Number(k) + 1} is bound to something this page has not got`;
    for (const f of ['lo', 'mid', 'hi', 'dead', 'curve', 'idle']) if (a[f] !== undefined && !(Number.isFinite(a[f]) && Math.abs(a[f]) <= 4)) return `axis ${Number(k) + 1}: ${f} is no number`;
    if (a.dead > 0.9 || a.dead < 0 || a.curve > 1 || a.curve < 0 || a.idle > 0.5 || a.idle < 0) return `axis ${Number(k) + 1} is out of range`;
    if (a.lo !== undefined && a.hi !== undefined && !(a.hi > a.lo)) return `axis ${Number(k) + 1} has no travel`;
  }
  for (const [k, does] of Object.entries(p.buttons || {})) {
    if (!whole(k, 256)) return `there is no button ${k}`;
    if (!Object.hasOwn(PRESSES, does) && !Object.hasOwn(HOLDS, does)) return `button ${Number(k) + 1} is bound to something this page has not got`;
  }
  for (const [k, does] of Object.entries(p.hats || {})) if (!/^\d{1,2}(,\d{1,2})?$/.test(k) || !Object.hasOwn(HATS, does)) return `the hat ${k} is bound to something this page has not got`;
  return '';
}

// Between visits, in the browser's own store; a page that may not have one flies on without.
export function load(storage) {
  try {
    const text = storage().getItem(STORE);
    return text ? fromText(text).devices || {} : {};
  } catch { return {}; }
}
export function save(storage, saved) {
  try {
    if (Object.keys(saved).length) storage().setItem(STORE, toText(saved));
    else storage().removeItem(STORE);
    return true;
  } catch { return false; }
}
