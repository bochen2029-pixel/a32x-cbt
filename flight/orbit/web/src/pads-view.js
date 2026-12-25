// pads-view.js — sticks, throttles, pedals and game pads on the page: every one that is connected, its axes and buttons moving
// on the screen as they move in the hand; what each was guessed to do, and how to change it: by moving the thing that is
// meant ("push the stick to the right"), or from a list; each axis with its way round, its ends, its dead zone and its
// curve, drawn with where it stands on it; and all of it kept, by device, or carried as text. STICKS, or /, opens it. The
// flight waits meanwhile, and nothing that is moved here reaches it: a small craft shows what it would do. pads.js has
// the rules. MIT.

import { AUTO } from './core.js';
import { AXES, DEFAULTS, Finder, HATS, HOLDS, KINDS, PRESSES, copy, fromText, guessWords, hatOf, labelOf, motorsOf, nameOf, place, save, shape, toText } from './pads.js';
import { Rumble } from './rumble.js';
import { drawHands } from './scenes-art.js';

const CSS = `
  #sticks { position: fixed; inset: 0; z-index: 7; display: none; pointer-events: auto; justify-content: center; align-items: flex-start;
    padding: calc(14px + env(safe-area-inset-top, 0px)) calc(12px + env(safe-area-inset-right, 0px)) calc(12px + env(safe-area-inset-bottom, 0px)) calc(12px + env(safe-area-inset-left, 0px));
    background: rgba(2, 4, 8, 0.7); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  #sticks.shown { display: flex; }
  #sticks .panel { width: 100%; max-width: 1180px; max-height: 100%; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: thin; }
  #sticks header { display: flex; align-items: baseline; gap: 14px; margin: 0 2px 12px; }
  #sticks h2 { margin: 0; font: 600 15px/1.3 var(--mono); letter-spacing: 0.1em; white-space: nowrap; }
  #sticks header p { margin: 0; flex: 1; color: var(--dim); font-size: 12.5px; }
  #sticks .cols { display: grid; grid-template-columns: minmax(0, 1fr) 352px; gap: 12px; align-items: start; }
  #sticks [hidden] { display: none !important; }
  #sticks .box { background: rgba(9, 13, 20, 0.94); border: 1px solid var(--line); border-radius: 7px; padding: 11px 12px; margin-bottom: 12px; }
  #sticks .box > h3 { margin: 0 0 2px; font: 600 14px/1.3 var(--sans); display: flex; align-items: center; gap: 9px; flex-wrap: wrap; }
  #sticks .tag { font: 600 10px/1 var(--mono); letter-spacing: 0.06em; padding: 3px 5px; border-radius: 3px; border: 1px solid currentColor; }
  #sticks .tag.guess { color: var(--target); } #sticks .tag.mine { color: #6fe08a; }
  #sticks .box > p { margin: 0 0 8px; color: var(--dim); font-size: 12px; line-height: 1.45; }
  #sticks button { font: 600 11px/1 var(--sans); letter-spacing: 0.05em; color: var(--ink); background: rgba(20, 28, 40, 0.9); border: 1px solid var(--line); border-radius: 5px; padding: 8px 10px; cursor: pointer; }
  #sticks button:hover { border-color: rgba(124, 199, 255, 0.7); }
  #sticks button.main { background: rgba(124, 199, 255, 0.17); border-color: rgba(124, 199, 255, 0.65); padding: 11px 14px; font-size: 12px; }
  #sticks button.small { padding: 5px 7px; font-size: 10.5px; }
  #sticks button[aria-pressed="true"] { border-color: var(--vector); color: var(--vector); }
  #sticks :is(button, select, input, textarea):focus-visible { outline: 2px solid var(--vector); outline-offset: 1px; }
  #sticks select { font: 12px/1.3 var(--sans); color: var(--ink); background: #101722; border: 1px solid var(--line); border-radius: 4px; padding: 4px 5px; min-width: 0; width: 100%; }
  #sticks .axes { display: grid; grid-template-columns: 46px minmax(70px, 1fr) minmax(112px, 168px) auto; gap: 6px 9px; align-items: center; }
  #sticks .axes > b { font: 600 11px/1 var(--mono); color: var(--dim); }
  #sticks .axes > b.live { color: var(--vector); }
  #sticks .bar { position: relative; height: 16px; border-radius: 3px; background: #0b1119; border: 1px solid rgba(170, 200, 230, 0.2); overflow: hidden; }
  #sticks .bar i { position: absolute; top: 0; bottom: 0; width: 3px; margin-left: -1.5px; background: var(--ink); }
  #sticks .bar s { position: absolute; top: 0; bottom: 0; background: rgba(124, 199, 255, 0.4); }
  #sticks .bar u { position: absolute; top: 0; bottom: 0; background: rgba(255, 179, 92, 0.14); }
  #sticks .tools { display: flex; gap: 5px; }
  #sticks .btns { display: grid; grid-template-columns: repeat(auto-fill, minmax(142px, 1fr)); gap: 5px 8px; margin-top: 11px; }
  #sticks .btns label { display: grid; grid-template-columns: 21px minmax(0, 1fr); align-items: center; gap: 5px; }
  #sticks .btns label > b { display: grid; place-items: center; height: 21px; border-radius: 50%; border: 1px solid var(--line); font: 600 10px/1 var(--mono); color: var(--dim); }
  #sticks .btns label.on > b { background: var(--vector); color: #04060a; border-color: var(--vector); }
  #sticks .btns select { padding: 3px 2px; font-size: 11.5px; }
  #sticks .rest { grid-column: 1 / -1; color: var(--dim); font-size: 11.5px; }
  #sticks .hat { display: grid; grid-template-columns: 46px 40px minmax(112px, 1fr); gap: 9px; align-items: center; margin-top: 9px; }
  #sticks .hat > b { font: 600 11px/1 var(--mono); color: var(--dim); }
  #sticks .rose { position: relative; width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--line); background: #0b1119; }
  #sticks .rose i { position: absolute; left: 12px; top: 12px; width: 10px; height: 10px; border-radius: 50%; background: var(--dim); }
  #sticks .rose.on i { background: var(--vector); }
  #sticks canvas { display: block; width: 100%; border-radius: 5px; background: #0b1119; }
  #sticks .ask { min-height: 118px; display: flex; flex-direction: column; gap: 8px; }
  #sticks .ask strong { font: 600 17px/1.35 var(--sans); }
  #sticks .ask em { font-style: normal; color: var(--target); font: 12px/1.4 var(--mono); min-height: 1.4em; }
  #sticks .ask .row { margin-top: auto; }
  #sticks .row { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
  #sticks .dots { display: flex; gap: 4px; } #sticks .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgba(170, 200, 230, 0.25); }
  #sticks .dots i.done { background: #6fe08a; } #sticks .dots i.now { background: var(--vector); } #sticks .dots i.skip { background: rgba(255, 179, 92, 0.6); }
  #sticks .jobs { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 5px 10px; align-items: center; font-size: 12.5px; }
  #sticks .jobs span { color: var(--dim); font-size: 11.5px; min-width: 0; } #sticks .jobs span div { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #sticks .tune label { display: grid; grid-template-columns: 74px 1fr 40px; gap: 8px; align-items: center; font-size: 12px; margin-top: 7px; }
  #sticks .tune input[type="range"] { width: 100%; accent-color: #7cc7ff; }
  #sticks .tune output { font: 11px/1 var(--mono); color: var(--dim); text-align: right; }
  #sticks textarea { width: 100%; box-sizing: border-box; height: 130px; margin: 8px 0; font: 11px/1.4 var(--mono); color: var(--ink); background: #0b1119; border: 1px solid var(--line); border-radius: 5px; padding: 7px;
    -webkit-user-select: text; user-select: text; }
  #sticks .word { color: var(--target); font-size: 12px; min-height: 1.3em; margin: 6px 0 0; }
  @media (max-width: 900px) {   /* one column: the craft, what to do, the devices, and the rest */
    #sticks .cols { grid-template-columns: minmax(0, 1fr); gap: 0; } #sticks .side { display: contents; } #sticks .side .box { order: 3; }
    #sticks .side .see { order: 0; } #sticks .side .task { order: 1; } #sticks .devices, #sticks .side .tune { order: 2; } #sticks .see canvas { max-width: 420px; margin: 0 auto; } }
  @media (max-width: 640px) { #sticks header { flex-wrap: wrap; } #sticks h2 { flex: 1; } #sticks header p { order: 3; flex-basis: 100%; }
    #sticks .axes { grid-template-columns: 42px minmax(50px, 1fr) minmax(96px, 132px); } #sticks .axes .tools { grid-column: 2 / -1; margin-bottom: 5px; } #sticks button { padding: 10px 11px; } }
`;

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const SETUP = ['roll', 'pitch', 'yaw', 'throttle', 'look', 'crew', 'brake', 'gear', 'view', 'tv', 'sas-next'];   // set up by moving it, in this order
const JOBS = ['pitch', 'roll', 'yaw', 'throttle', 'look', 'toe', 'crew', 'brake', 'gear', 'view', 'tv', 'sas-next', 'return', 'faster', 'slower', 'scenes'];
const HAT_BUTTONS = ['lookX+', 'lookY-', 'lookX-'];   // a hat of four buttons, its up found first
const askOf = (does) => (AXES[does] ? AXES[does].ask : does === 'look' ? 'Push the hat up' : HAT_BUTTONS.includes(does) ? `And the same hat ${{ 'lookX+': 'to the right', 'lookY-': 'down', 'lookX-': 'to the left' }[does]}` : `Press the button for: ${labelOf(does).toLowerCase()}`);
const wordOf = (does) => (does === 'look' ? HATS.look : labelOf(does));
const pct = (v) => `${Math.round(100 * v)}%`;

export const pads = {
  name: 'pads',
  open: false,
  tuned: null,     // the axis being tuned: { key, axis }
  finding: null,   // what is being bound: { does, finder, steps, at, results }
  rumble: new Rumble(),

  init(ctx) {
    this.ctx = ctx;
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    this.build(ctx);
    const grid = document.getElementById('buttons');
    if (grid) {
      const b = el('button', { type: 'button', id: 'btn-pads', textContent: 'STICKS' });
      b.dataset.cmd = 'pads';
      b.addEventListener('click', (e) => { ctx.input.commands.push('pads'); e.stopPropagation(); });
      const page = [...grid.querySelectorAll('.group')].pop() || grid;
      page.insertBefore(b, document.getElementById('btn-help') || null);
    }
    window.addEventListener('keydown', (e) => {   // while it is open, Esc and / are its own, and the rest its boxes'
      if (!this.open) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape' && this.finding) this.stopFinding();
      else if (e.key === 'Escape' || (e.key === '/' && !['TEXTAREA', 'INPUT'].includes(e.target.tagName))) { e.preventDefault(); ctx.input.commands.push('pads'); }
      else if (e.key === 'Backspace' && e.target.tagName !== 'TEXTAREA') e.preventDefault();
    }, true);
    if (new URLSearchParams(location.search).has('sticks')) this.show(ctx, true);
  },

  command(c, ctx) {
    if (c === 'pads') { this.show(ctx, !this.open); return true; }
    return false;
  },

  // Each frame of the flight: what the devices have to say, said; and a stick moved while a crew flies, answered.
  update(ctx) {
    const p = ctx.input.pads;
    const felt = this.rumble.feel(ctx.core, ctx.dt);
    if (felt && !p.quiet) p.shake(felt);
    ctx.input.glance.way = ctx.VIEWS[ctx.state.view] === 'cockpit' ? -1 : 1;
    if (p.notes.length && !this.open) {
      const n = p.notes[p.notes.length - 1];
      const d = p.devices.find((x) => x.key === n.key);
      ctx.say(n.text + (d && d.profile.guessed && !n.gone ? `. ${this.touch ? 'STICKS' : '/'} shows it, and changes it` : ''));
      p.notes = [];
    }
    if (ctx.input.flown && Math.round(ctx.s.auto) !== AUTO.off && !(ctx.now < this.told)) {
      const at = p.devices.map((d) => [d, Object.keys(d.profile.buttons).find((k) => d.profile.buttons[k] === 'crew')]).find(([, k]) => k !== undefined);
      ctx.say(`The crew has the controls: ${at ? `button ${Number(at[1]) + 1}, or ` : ''}${this.touch ? 'CREW' : 'Space'} takes them`);
      this.told = ctx.now + 12000;
    }
  },

  hud(ctx) {
    const w = ctx.input.pads.waiting();
    return w && Math.round(ctx.s.auto) === AUTO.off ? [`THR  the lever stands at ${pct(w.at)}, the throttle at ${pct(ctx.input.hands.throttle)}: moved, it takes it`] : [];
  },

  // ---- the page ----------------------------------------------------------------------------------------------------

  build(ctx) {
    const close = el('button', { type: 'button', textContent: this.touch ? 'CLOSE' : 'CLOSE · Esc' });
    close.addEventListener('click', () => ctx.input.commands.push('pads'));
    this.left = el('div', { className: 'devices' });
    this.craft = el('canvas', { width: 640, height: 330 });
    this.craft.setAttribute('aria-label', 'The craft, as the hands have it');
    this.task = el('div', { className: 'box task' });
    this.side = el('div', { className: 'side' }, el('div', { className: 'box see' }, this.craft), this.task, (this.tune = el('div', { className: 'box tune', hidden: true })), (this.jobs = el('div', { className: 'box' })), (this.text = el('div', { className: 'box' })));
    this.box = el('div', { id: 'sticks' }, el('div', { className: 'panel' },
      el('header', {}, el('h2', { textContent: 'STICKS AND THROTTLES' }), el('p', { textContent: 'What is connected, moving as you move it. The flight waits, and none of it reaches the craft but this one.' }), close),
      el('div', { className: 'cols' }, this.left, this.side)));
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-modal', 'true');
    this.box.setAttribute('aria-label', 'Sticks and throttles');
    this.box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    document.getElementById('hud').append(this.box);
  },

  show(ctx, on) {
    if (on === this.open) return;
    this.open = on;
    this.box.classList.toggle('shown', on);
    ctx.input.pads.quiet = on;
    if (on) {
      this.warp = ctx.state.warp;
      ctx.state.warp = 0;
      ctx.input.held.clear();
      this.drawn = '';
      this.last = performance.now();
      const loop = (now) => { if (!this.open) return; this.live(Math.min(0.1, (now - this.last) / 1000)); this.last = now; requestAnimationFrame(loop); };
      this.live(0);
      requestAnimationFrame(loop);
    } else {
      this.stopFinding();
      ctx.state.warp = this.warp || 1;
      ctx.state.debt = 0;
      ctx.input.pads.letGo();
      if (this.box.contains(document.activeElement)) document.activeElement.blur();
    }
  },

  // A change made: kept, and shown.
  kept(word = '') {
    const ok = save(() => window.localStorage, this.ctx.input.pads.saved);
    this.word = ok ? word : `${word ? `${word}. ` : ''}This page may keep nothing here: take it as text, below`;
    this.drawn = '';
  },

  // What the page's parts are drawn from: when it changes they are drawn afresh, and between times only what moves is.
  standing() {
    const P = this.ctx.input.pads;
    return JSON.stringify([P.devices.map((d) => [d.key, d.profile, (d.pad.axes || []).map((_, i) => this.stirred(d, i))]), this.finding && [this.finding.does, this.finding.at], this.tuned, this.word, this.asText, this.ctx.input.padsRefused]);
  },

  // ---- drawn each frame ---------------------------------------------------------------------------------------------

  live(dt) {
    const P = this.ctx.input.pads;
    P.notes = [];
    const now = this.standing();
    if (now !== this.drawn) { this.drawn = now; this.render(); }
    for (const f of this.lively) f();
    this.find(dt);
    // the craft: what the devices would ask now, and the throttle where a lever stands
    const h = { pitch: 0, roll: 0, yaw: 0, throttle: 0, gear: true, brake: 0 };
    for (const d of P.devices) {
      for (const [k, a] of Object.entries(d.profile.axes)) {
        const v = (d.pad.axes || [])[k];
        if (v === undefined) continue;
        if (a.does in h && a.does !== 'throttle') h[a.does] += shape(v, a);
        if (a.does === 'throttle') h.throttle = Math.max(h.throttle, place(v, a));
        if (a.does === 'toe' && d.seen[k] && d.seen[k].hi - d.seen[k].lo > 0.25) h.brake = Math.max(h.brake, place(v, a.rest === undefined ? { ...a, flip: d.seen[k].from > 0.5 } : a));
      }
    }
    for (const k of ['pitch', 'roll', 'yaw']) h[k] = Math.max(-1, Math.min(1, h[k]));
    const g = this.craft.getContext('2d');
    if (g) drawHands(g, this.craft.width, this.craft.height, h);
  },

  // ---- the parts -----------------------------------------------------------------------------------------------------

  render() {
    const P = this.ctx.input.pads;
    this.lively = [];
    this.left.replaceChildren(...(P.devices.length ? P.devices.map((d) => this.device(d)) : [this.nothing()]));
    this.renderTask(P);
    this.renderTune(P);
    this.renderJobs(P);
    this.renderText(P);
  },

  nothing() {
    const refused = this.ctx.input.padsRefused;
    return el('div', { className: 'box' }, el('h3', { textContent: refused ? 'This page may not read game controllers here' : 'Nothing is connected that this page can see' }),
      el('p', { textContent: refused ? 'The page that holds this one forbids it. Opened in a tab of its own, or from a file, it may.' : 'Plug it in and press one of its buttons: a browser tells a page of a stick only once it is used. A stick, a throttle and pedals can all be connected at once.' }),
      el('p', { textContent: 'Nobody who wrote this page has a stick to try it with. What it takes yours for is a guess, from its name and how it behaves, until you bind it.' }));
  },

  options(select, value, groups) {
    select.append(el('option', { value: '', textContent: '·  nothing' }));
    for (const [name, list] of groups) select.append(el('optgroup', { label: name }, ...Object.entries(list).map(([k, v]) => el('option', { value: k, textContent: v.label || v }))));
    select.value = value || '';
    return select;
  },

  device(d) {
    const P = this.ctx.input.pads, p = d.profile, forget = el('button', { type: 'button', className: 'small', textContent: 'GUESS AGAIN' });
    forget.addEventListener('click', () => { P.forget(d.key); this.tuned = null; this.kept(`${d.name}: guessed at afresh`); });
    const still = el('button', { type: 'button', className: 'small', textContent: p.still ? 'SHAKES: OFF' : 'SHAKES: ON', title: 'Whether it shakes in the hand: a landing, the port, the air breaking up over the wing' });
    still.setAttribute('aria-pressed', String(!p.still));
    still.addEventListener('click', () => { P.change(d.key, (x) => { if (x.still) delete x.still; else x.still = true; }); this.kept(); if (!d.profile.still) P.shake({ strong: 0.6, weak: 0.6, s: 0.25 }); });
    const head = el('h3', {}, d.name, el('span', { className: `tag ${p.guessed ? 'guess' : 'mine'}`, textContent: p.guessed ? 'A GUESS' : 'YOURS' }), ...(p.guessed ? [] : [forget]), ...(motorsOf(d.pad) ? [still] : []));
    const words = el('p', { textContent: p.guessed ? `${guessWords(d).replace(/^t/, 'T')}. Wrong? Set it up by moving it, or change it here.` : `${KINDS[d.kind].replace(/^a/, 'A').replace(/^[pb]/, (c) => c.toUpperCase())}, as you bound it.` });
    const axes = el('div', { className: 'axes' }), hatted = new Set(Object.keys(p.hats).flatMap((k) => k.split(',')));
    // Those that do nothing and have not moved are only counted: some browsers give every device ten.
    const all = (d.pad.axes || []).map((_, i) => i).filter((i) => !hatted.has(String(i))), idle = all.filter((i) => !p.axes[i] && !this.stirred(d, i));
    for (const i of all) if (!idle.includes(i)) axes.append(...this.axisRow(d, i));
    if (idle.length) axes.append(el('span', { className: 'rest', textContent: `${idle.length > 1 ? `Axes ${idle.map((i) => i + 1).join(', ')}` : `Axis ${idle[0] + 1}`}: not moved yet` }));
    const box = el('div', { className: 'box' }, head, words, axes);
    for (const k of Object.keys(p.hats)) box.append(this.hatRow(d, k));
    if ((d.pad.buttons || []).length) box.append(el('div', { className: 'btns' }, ...d.pad.buttons.map((_, i) => this.buttonCell(d, i))));
    return box;
  },

  stirred: (d, i) => !!d.seen[i] && d.seen[i].hi - d.seen[i].lo > 0.1,

  axisRow(d, i) {
    const P = this.ctx.input.pads, a = d.profile.axes[i], isPlace = a && AXES[a.does].place;
    const label = el('b', { textContent: `Axis ${i + 1}` }), dead = el('u'), fill = el('s'), mark = el('i'), bar = el('div', { className: 'bar' }, dead, fill, mark);
    const pick = this.options(el('select'), a && a.does, [['Flying', { roll: AXES.roll, pitch: AXES.pitch, yaw: AXES.yaw, throttle: AXES.throttle, toe: AXES.toe }], ['Looking', { lookX: AXES.lookX, lookY: AXES.lookY }], ['The small thrusters', { tx: AXES.tx, ty: AXES.ty, tz: AXES.tz }]]);
    pick.setAttribute('aria-label', `What axis ${i + 1} does`);
    pick.addEventListener('change', () => {
      P.change(d.key, (p) => { if (pick.value) p.axes[i] = { ...(p.axes[i] || {}), does: pick.value, ...(pick.value === 'throttle' && !p.axes[i] ? { flip: true } : {}) }; else delete p.axes[i]; });
      this.kept(pick.value ? `Axis ${i + 1}: ${labelOf(pick.value).toLowerCase()}` : `Axis ${i + 1}: nothing`);
    });
    const tools = el('div', { className: 'tools' });
    if (a) {
      const flip = el('button', { type: 'button', className: 'small', textContent: '⇄', title: 'The other way round' }), tune = el('button', { type: 'button', className: 'small', textContent: 'TUNE' });
      flip.setAttribute('aria-label', `Axis ${i + 1} the other way round`);
      flip.setAttribute('aria-pressed', String(!!a.flip));
      flip.addEventListener('click', () => { P.change(d.key, (p) => { p.axes[i].flip = !p.axes[i].flip; }); this.kept(`Axis ${i + 1}: the other way round`); });
      tune.setAttribute('aria-pressed', String(!!this.tuned && this.tuned.key === d.key && this.tuned.axis === i));
      tune.addEventListener('click', () => { this.tuned = this.tuned && this.tuned.key === d.key && this.tuned.axis === i ? null : { key: d.key, axis: i }; });
      tools.append(flip, tune);
      if (!isPlace) { const w = { ...DEFAULTS, ...a }, at = (x) => 50 + 50 * x; dead.style.left = `${at(w.mid - w.dead * (w.mid - w.lo))}%`; dead.style.right = `${100 - at(w.mid + w.dead * (w.hi - w.mid))}%`; }
    }
    this.lively.push(() => {
      const v = (d.pad.axes || [])[i] ?? 0, x = 50 + 50 * Math.max(-1, Math.min(1, v));
      mark.style.left = `${x}%`;
      const from = isPlace ? (a.flip ? 100 : 0) : 50;
      fill.style.left = `${Math.min(from, x)}%`; fill.style.width = `${a ? Math.abs(x - from) : 0}%`;
      label.classList.toggle('live', !!d.seen[i] && d.seen[i].still < 0.4 && d.seen[i].hi - d.seen[i].lo > 0.1);
    });
    return [label, bar, pick, tools];
  },

  hatRow(d, k) {
    const P = this.ctx.input.pads, dot = el('i'), rose = el('div', { className: 'rose' }, dot), pick = el('select');
    for (const [v, t] of Object.entries(HATS)) pick.append(el('option', { value: v, textContent: t }));
    pick.value = d.profile.hats[k];
    pick.setAttribute('aria-label', 'What the hat does');
    pick.addEventListener('change', () => { P.change(d.key, (p) => { p.hats[k] = pick.value; }); this.kept(`The hat: ${HATS[pick.value].toLowerCase()}`); });
    this.lively.push(() => {
      const ax = d.pad.axes || [], h = k.includes(',') ? [Math.sign(ax[k.split(',')[0]] || 0), -Math.sign(ax[k.split(',')[1]] || 0)] : hatOf(ax[k]) || [0, 0];
      dot.style.transform = `translate(${h[0] * 10}px, ${-h[1] * 10}px)`;
      rose.classList.toggle('on', !!(h[0] || h[1]));
    });
    return el('div', { className: 'hat' }, el('b', { textContent: 'Hat' }), rose, pick);
  },

  buttonCell(d, i) {
    const P = this.ctx.input.pads, pick = this.options(el('select'), d.profile.buttons[i], [['Once', PRESSES], ['While it is held', HOLDS]]);
    pick.setAttribute('aria-label', `What button ${i + 1} does`);
    pick.addEventListener('change', () => { P.change(d.key, (p) => { if (pick.value) p.buttons[i] = pick.value; else delete p.buttons[i]; }); this.kept(`Button ${i + 1}: ${pick.value ? labelOf(pick.value).toLowerCase() : 'nothing'}`); });
    const cell = el('label', {}, el('b', { textContent: String(i + 1) }), pick);
    this.lively.push(() => { const b = (d.pad.buttons || [])[i]; cell.classList.toggle('on', !!b && (b.pressed || b.value > 0.5)); });
    return cell;
  },

  // ---- set up by moving it ------------------------------------------------------------------------------------------

  renderTask(P) {
    const f = this.finding, box = this.task;
    box.hidden = this.jobs.hidden = !P.devices.length;   // with nothing connected there is nothing to set up
    if (!f) {
      const go = el('button', { type: 'button', className: 'main', textContent: 'SET IT UP BY MOVING IT' });
      go.addEventListener('click', () => this.startFinding(SETUP));
      box.replaceChildren(el('h3', { textContent: 'Fly it now, or set it up' }),
        el('p', { textContent: 'It flies as it is listed here. To make it yours, press this and do what it asks: a push to the right is a push to the right, whichever way round the thing was made.' }),
        go, el('p', { className: 'word', textContent: this.word || '' }));
      return;
    }
    const strong = el('strong', { textContent: askOf(f.does) }), live = el('em');
    const button = (text, fn) => { const b = el('button', { type: 'button', textContent: text }); b.addEventListener('click', fn); return b; };
    const dots = el('div', { className: 'dots' }, ...f.steps.map((s, i) => el('i', { className: i === f.at ? 'now' : f.results[i] || '' })));
    box.replaceChildren(el('div', { className: 'ask' }, dots, strong, live, el('div', { className: 'row' },
      button(f.steps.length > 1 ? 'SKIP' : 'CANCEL', () => this.nextStep('skip')), ...(f.at > 0 ? [button('BACK', () => { f.at -= 1; this.beginStep(); })] : []), ...(f.steps.length > 1 ? [button('STOP HERE', () => this.stopFinding('Stopped: what was bound is kept'))] : []))));
    this.lively.push(() => { const l = f.finder.leading; live.textContent = this.gotWord || (l && AXES[f.does] ? `axis ${l.axis + 1} is moving${P.devices.length > 1 ? `, on ${l.name}` : ''}` : ''); });
  },

  startFinding(steps) {
    this.finding = { steps: [...steps], at: 0, results: [] };
    this.beginStep();
  },

  beginStep() {
    const f = this.finding, P = this.ctx.input.pads;
    f.does = f.steps[f.at];
    f.finder = new Finder(f.does, P.devices);
    f.wait = 0;
    this.gotWord = '';
    this.drawn = '';
  },

  nextStep(result) {
    const f = this.finding;
    f.results[f.at] = result;
    f.at += 1;
    if (f.at < f.steps.length) this.beginStep();
    else this.stopFinding(f.results.includes('done') ? 'It is yours, and kept for next time' : 'Nothing was changed');
  },

  stopFinding(word) {
    if (!this.finding) return;
    this.finding = null;
    this.gotWord = '';
    if (word) this.word = word;
    this.drawn = '';
  },

  find(dt) {
    const f = this.finding, P = this.ctx.input.pads;
    if (!f) return;
    if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) this.nextStep('done'); return; }   // the answer is left to be read a moment
    const got = f.finder.look(P.devices, dt);
    if (!got) return;
    if (f.does === 'look' && got.button !== undefined) {   // the hat is four buttons: its other three are asked for
      P.bind('lookY+', got);
      if (f.steps[f.at + 1] !== 'lookX+') f.steps.splice(f.at + 1, 0, ...HAT_BUTTONS);
    } else P.bind(f.does, got);
    const many = P.devices.length > 1 ? `${got.name}, ` : '';
    this.kept();
    this.gotWord = `${wordOf(f.does)}: ${many}${got.button !== undefined ? `button ${got.button + 1}` : got.hat !== undefined ? 'the hat' : `axis ${got.axis + 1}`}`;
    f.wait = 0.7;
  },

  // ---- one axis, tuned ------------------------------------------------------------------------------------------------

  renderTune(P) {
    const t = this.tuned, d = t && P.devices.find((x) => x.key === t.key), a = d && d.profile.axes[t.axis];
    this.tune.hidden = !a;
    if (!a) return;
    const isPlace = AXES[a.does].place, canvas = el('canvas', { width: 640, height: 400 }), w = { ...DEFAULTS, ...a };
    const slide = (name, key, max, fmt = pct) => {
      const input = el('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round((w[key] / max) * 100) }), out = el('output', { textContent: fmt(w[key]) });
      input.addEventListener('input', () => {   // felt at once; the page is drawn afresh when it is let go of
        const v = (Number(input.value) / 100) * max;
        P.change(d.key, (p) => { p.axes[t.axis][key] = v; });
        out.textContent = fmt(v);
        save(() => window.localStorage, P.saved);
        this.drawn = this.standing();
      });
      input.addEventListener('change', () => { this.kept(); });
      return el('label', {}, name, input, out);
    };
    const learn = el('button', { type: 'button', className: 'small', textContent: this.learning ? 'THAT IS BOTH ENDS' : 'LEARN ITS ENDS' });
    learn.setAttribute('aria-pressed', String(!!this.learning));
    learn.addEventListener('click', () => {
      if (!this.learning) { const v = d.pad.axes[t.axis]; this.learning = { lo: v, hi: v, mid: v }; this.word = 'Move it right over both ways, let it come to rest, and press again'; }
      else {
        const l = this.learning;
        if (l.hi - l.lo > 0.3) { P.change(d.key, (p) => { Object.assign(p.axes[t.axis], { lo: l.lo, hi: l.hi, mid: isPlace ? 0 : Math.min(l.hi - 0.05, Math.max(l.lo + 0.05, l.mid)) }); }); this.kept(`Axis ${t.axis + 1}: its ends learnt`); }
        else this.word = 'It was hardly moved: its ends are as they were';
        this.learning = null;
      }
      this.drawn = '';
    });
    this.tune.replaceChildren(el('h3', { textContent: `${labelOf(a.does)}: axis ${t.axis + 1}` }), el('p', { textContent: `${d.name}. Across: how far it is moved. Up: what the craft is asked.` }), canvas,
      ...(isPlace ? [slide('Shut below', 'idle', 0.3)] : [slide('Dead zone', 'dead', 0.4), slide('Curve', 'curve', 1)]), el('div', { className: 'row', style: 'margin-top:9px' }, learn));
    this.lively.push(() => {
      const v = (d.pad.axes || [])[t.axis] ?? 0;
      if (this.learning) { this.learning.lo = Math.min(this.learning.lo, v); this.learning.hi = Math.max(this.learning.hi, v); this.learning.mid = v; }
      this.graph(canvas, d.profile.axes[t.axis] || a, v, isPlace);
    });
  },

  graph(canvas, a, v, isPlace) {
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, m = 34, w = { ...DEFAULTS, ...a }, fn = isPlace ? place : shape;
    if (!g) return;
    const lo = this.learning ? -1 : w.lo, hi = this.learning ? 1 : w.hi, X = (r) => m + ((r - lo) / (hi - lo)) * (W - 2 * m), Y = (y) => (isPlace ? H - m - y * (H - 2 * m) : H / 2 - y * (H / 2 - m));
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(170,200,230,0.16)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { const x = m + (i / 4) * (W - 2 * m), y = m + (i / 4) * (H - 2 * m); g.beginPath(); g.moveTo(x, m); g.lineTo(x, H - m); g.moveTo(m, y); g.lineTo(W - m, y); g.stroke(); }
    if (!isPlace) { const l = X(w.mid - w.dead * (w.mid - w.lo)), r = X(w.mid + w.dead * (w.hi - w.mid)); g.fillStyle = 'rgba(255,179,92,0.14)'; g.fillRect(l, m, r - l, H - 2 * m); }
    g.strokeStyle = '#7cc7ff'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i <= 200; i++) { const r = lo + ((hi - lo) * i) / 200, x = X(r), y = Y(fn(r, a)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    if (this.learning) { g.fillStyle = 'rgba(111,224,138,0.18)'; g.fillRect(X(this.learning.lo), m, X(this.learning.hi) - X(this.learning.lo), H - 2 * m); }
    const at = [X(Math.max(lo, Math.min(hi, v))), Y(fn(v, a))];
    g.strokeStyle = 'rgba(238,243,248,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(at[0], H - m); g.lineTo(at[0], at[1]); g.lineTo(m, at[1]); g.stroke();
    g.fillStyle = '#ffb35c'; g.beginPath(); g.arc(at[0], at[1], 12, 0, 2 * Math.PI); g.fill();
  },

  // ---- by job, and as text ----------------------------------------------------------------------------------------------

  renderJobs(P) {
    const where = (does) => {
      const out = [];
      for (const d of P.devices) {
        const n = P.devices.length > 1 ? `, ${d.name}` : '';
        for (const [k, a] of Object.entries(d.profile.axes)) if (a.does === does) out.push(`axis ${Number(k) + 1}${n}`);
        for (const [k, b] of Object.entries(d.profile.buttons)) if (b === does || (does === 'throttle' && b.startsWith('throttle')) || (does === 'look' && b.startsWith('look'))) out.push(`button ${Number(k) + 1}${n}`);
        for (const h of Object.values(d.profile.hats)) if (h === does) out.push(`hat${n}`);
      }
      return out;
    };
    const rows = JOBS.flatMap((does) => {
      const b = el('button', { type: 'button', className: 'small', textContent: 'BIND' });
      b.setAttribute('aria-label', `Bind: ${wordOf(does)}`);
      b.addEventListener('click', () => { this.word = ''; this.startFinding([does]); this.task.scrollIntoView({ block: 'nearest' }); });
      const at = where(does);
      return [el('b', { textContent: wordOf(does), style: 'font-weight:600' }), el('span', { title: at.join('; ') }, ...(at.length ? at.map((t) => el('div', { textContent: t })) : ['·'])), b];
    });
    this.jobs.replaceChildren(el('h3', { textContent: 'One at a time' }), el('p', { textContent: 'Press BIND, then move or press the thing you want for it.' }), el('div', { className: 'jobs' }, ...rows));
  },

  renderText(P) {
    const box = this.text;
    if (!this.asText) {
      const b = el('button', { type: 'button', textContent: 'AS TEXT' });
      b.addEventListener('click', () => { this.asText = true; });
      box.replaceChildren(el('h3', { textContent: 'Kept in this browser, by device' }), el('p', { textContent: 'To carry it to another, or to keep a copy, take it as text; and text taken so can be read in here.' }), b);
      return;
    }
    const area = el('textarea', { value: Object.keys(P.saved).length ? toText(P.saved) : '', spellcheck: false, placeholder: 'Nothing of yours is bound yet. Paste here what you took from another browser, and press READ IT IN.' }), word = el('p', { className: 'word' });
    area.setAttribute('aria-label', 'The bindings as text');
    const copyIt = el('button', { type: 'button', textContent: 'COPY' }), read = el('button', { type: 'button', textContent: 'READ IT IN' }), shut = el('button', { type: 'button', textContent: 'DONE' });
    copyIt.addEventListener('click', async () => {
      area.focus(); area.select();
      let ok = false;
      try { await navigator.clipboard.writeText(area.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { ok = false; } }
      word.textContent = ok ? 'Copied' : 'This page may not copy: it is selected, so Ctrl-C, or a long press, copies it';
    });
    read.addEventListener('click', () => {
      const got = fromText(area.value);
      if (got.error) { word.textContent = got.error; return; }
      const names = Object.keys(got.devices);
      Object.assign(P.saved, copy(got.devices));
      for (const d of P.devices) if (got.devices[d.key]) d.profile = copy(got.devices[d.key]);
      this.kept(names.length ? `Read in: ${names.map(nameOf).join(', ')}` : 'There was nothing bound in it');
      this.asText = false;
    });
    shut.addEventListener('click', () => { this.asText = false; });
    box.replaceChildren(el('h3', { textContent: 'As text' }), area, el('div', { className: 'row' }, copyIt, read, shut), word);
  },
};
