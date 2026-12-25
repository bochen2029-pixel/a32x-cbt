// front-view.js — the page's front. It opens on a title: what this is, and three things to press; the instruments wait behind
// it, and come with the first key, or when the crew lets the brakes go. The buttons, the other parts' too, go into named
// panels, and what the crew cannot do from here is not shown; under a phone's thumbs are the few that matter now. The help
// is pages of keys over the scene, and the flight waits while it is read. front.js has the rules. MIT.

import { autoland } from './autoland-view.js';
import { AUTO, PH } from './core.js';
import { fd } from './fd-view.js';
import { GROUPS, KEYS, SHOWS, lit, offers, thumbs, waitLine } from './front.js';
import { coach } from './hud.js';
import { HELP_PAGES, HELP_TOUCH, HELP_TOUCH_PAGES, helpHtml } from './input.js';
import { RET_PH, canReturn } from './return-view.js';
import { HAND_KEYS, tour } from './tour.js';

const SHORT = { Backspace: '⌫', 'Shift-C': '⇧C', 'Shift-G': '⇧G', Enter: '↵' };   // a key's name, where it must fit on a button
const QUIET_S = 6;                                               // so long with no hand on anything, a crew flying, and the panels step back
const EVERY_MS = 150;                                            // how often what is shown is looked at again

export const front = {
  name: 'front',
  first: null,      // the title, while it stands
  waiting: null,    // the time as it ran before the help was opened: { warp }
  count: 0,         // the buttons arranged so far
  shownAt: -1e9,
  told: 0,

  init(ctx) {
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.buttons = document.getElementById('buttons');
    this.help = document.getElementById('help');
    this.help.innerHTML = helpHtml(this.touch ? HELP_TOUCH_PAGES : HELP_PAGES, 'CONTROLS',
      this.touch ? 'The flight waits. A tap puts this away.' : 'The flight waits. Press any of these and it happens; H or Esc goes back.');
    this.help.addEventListener('click', () => this.help.classList.remove('shown'));
    document.getElementById('readouts').addEventListener('click', () => ctx.input.commands.push('numbers'));
    window.addEventListener('keydown', (e) => this.key(ctx, e), true);
    this.touchedAt = 0;
    for (const what of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focusin']) window.addEventListener(what, () => { this.touchedAt = performance.now(); this.quiet(false); }, { capture: true, passive: true });
    this.ctx = ctx;
    ctx.front = this;
    this.pressed(ctx.renderer.domElement);
    if (document.body.classList.contains('first')) this.open(ctx, document.getElementById('first'));
    queueMicrotask(() => this.show(ctx));   // the parts after this one add their buttons as they start
  },

  // ---- the title ---------------------------------------------------------------------------------------------------

  open(ctx, title) {
    this.first = title;
    title.dataset.ready = '1';
    title.addEventListener('click', (e) => {
      const way = e.target.closest ? e.target.closest('button') : null;
      if (way) { e.stopPropagation(); ctx.input.commands.push(way.dataset.first); }
    });
    if (title.dataset.asked) ctx.input.commands.push(title.dataset.asked);   // chosen while the page loaded
  },

  // On the view, beside everything, a drag looks about as ever. A click or a tap that is no drag puts the title away, and
  // brings the panels back.
  pressed(view) {
    let from = null;
    view.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
    view.addEventListener('pointerup', (e) => {
      if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6) { this.leave(); this.clear(false); }
      from = null;
    });
  },

  // The view alone: every panel, mark and display put away, and what the page says and the tour tells left. The same key, or a
  // click on the view, brings them back, and so does anything that has a page of its own to show.
  clear(on) {
    if (on === document.body.classList.contains('clear')) return;
    document.body.classList.toggle('clear', on);
    // and the gates drawn in the air for a pilot to fly through, on a layer the camera does not see
    const path = autoland.path || {};
    for (const aid of [fd.gates, path.lines, path.pad]) if (aid) aid.layers.set(on ? 1 : 0);
    if (on) this.ctx.say(`The view alone: ${this.touch ? 'a tap on it' : '], or a click on it,'} brings the panels back`);
  },

  leave() {
    const title = this.first;
    if (!title) return;
    this.first = null;
    document.body.classList.remove('first');
    title.classList.add('going');
    if (title.contains(document.activeElement)) document.activeElement.blur();
    setTimeout(() => title.remove(), 600);
  },

  // Its keys, ahead of the flight's: the arrows go from one way to the next and Enter takes the first unless one is chosen.
  // A key that gives a command puts it away as the command does; any other that types, here.
  key(ctx, e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (this.help.classList.contains('shown')) this.help.classList.remove('shown');
      else if (this.first) this.leave();
      else this.clear(false);
      return;
    }
    if (!this.first) return;
    const ways = [...this.first.querySelectorAll('button')], at = ways.indexOf(document.activeElement);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      e.stopImmediatePropagation();
      ways[at < 0 ? (step > 0 ? 0 : ways.length - 1) : (at + step + ways.length) % ways.length].focus();
    } else if (e.key === 'Enter' && at < 0) {
      e.stopImmediatePropagation();
      if (!e.repeat) ctx.input.commands.push(ways[0].dataset.first);
    } else if (e.key.length === 1 && !(e.key === ' ' && at >= 0)) this.typed = true;   // gone with the frame, once its command has been seen
  },

  command(c) {
    if (this.first) {
      this.mine = c === 'crew';
      this.leave();
    }
    if (c !== 'help') this.help.classList.remove('shown');   // what was read is being done
    if (['scenes', 'challenges', 'tour', 'tour-landing', 'show'].includes(c)) this.teaching = false;   // the first take-off's lines are not another place's
    if (c === 'clear') { this.clear(!document.body.classList.contains('clear')); return true; }
    if (c === 'numbers') { this.clear(false); this.ctx.say(this.ctx.hud.numbers()); return true; }
    if (['help', 'scenes', 'challenges', 'pads', 'map', 'reset'].includes(c)) this.clear(false);
    return false;
  },

  // While a crew flies and no hand has been on anything for a while, the buttons and the readouts step back, as a film player's do: the
  // picture is what there is to look at. The line that says what the craft is doing stays, and what a move of the mouse or
  // any key brings back is where it was. Not the buttons of a touch screen, where a thumb would press what it cannot see. The path
  // drawn in the sky goes with them (ctx.quiet, 0 to 1: autoland-view.js, fd-view.js): it is for whoever flies by it.
  quiet(on, dt = 0) {
    const c = this.ctx, k = c.quiet || 0;
    c.quiet = on ? Math.min(1, k + dt / 1.4) : Math.max(0, k - dt / 0.3);
    const away = on && !this.touch;
    if (away !== document.body.classList.contains('quiet')) document.body.classList.toggle('quiet', away);
  },

  update(ctx) {
    const s = ctx.s, hands = ctx.input.hands, byHand = Math.round(s.auto) === AUTO.off;
    this.quiet(!byHand && !this.first && s.crashed === 0 && !this.help.classList.contains('shown') && performance.now() - this.touchedAt > QUIET_S * 1000, ctx.dt);
    if (this.first) {
      if (this.typed || byHand || Math.round(s.phase) !== PH.hold) this.leave();
      else {
        const line = waitLine(s), at = this.first.querySelector('.wait');
        if (at.textContent !== line) at.textContent = line;
      }
    }
    // Taken from the title, the craft is ready to go: it stands without the brakes, so that power is all it needs. And the
    // hint under the status line (hud.js, coach) is said aloud as it changes, until the craft is on its way up.
    if (this.mine && byHand) {
      if (s.onGround > 0.5) hands.brake = 0;
      this.teaching = true;
      this.taught = '';
    }
    this.mine = false;
    if (this.teaching) {
      const line = byHand && s.crashed === 0 ? coach(s, hands, this.touch) : '';
      if (line && line !== this.taught) ctx.say(this.taught ? line : `Your controls: ${line}`);
      this.taught = line || this.taught;
      if (!byHand || s.crashed > 0 || s.alt > 1500) this.teaching = false;
    }
    // The flight waits while the help is read.
    const reading = this.help.classList.contains('shown');
    if (reading && !this.waiting) {
      this.waiting = { warp: ctx.state.warp };
      ctx.state.warp = 0;
    } else if (!reading && this.waiting) {
      if (ctx.state.warp === 0) ctx.state.warp = this.waiting.warp || 1;
      ctx.state.debt = 0;
      this.waiting = null;
    }
    // Hands on the flying keys, or on the screen's stick, while the crew flies: nothing comes of it, so say why. (A stick's
    // are answered by pads-view.js; the tour ends at a touch, and says so itself.)
    const pushing = [...ctx.input.held].some((k) => HAND_KEYS.has(k)) || ctx.input.touch.active || ctx.input.throttleDrag;
    if (this.toured && !tour.on) this.told = ctx.now + 6000;
    this.toured = tour.on;
    if (pushing && !byHand && s.crashed === 0 && !tour.on && !reading && !(ctx.now < this.told) && !(ctx.core.dock && ctx.core.dock.docked > 0.5)) {
      ctx.say(`The crew has the controls: ${this.touch ? 'CREW' : 'Space'} takes them`);
      this.told = ctx.now + 12000;
    }
    if (ctx.now - this.shownAt >= EVERY_MS) this.show(ctx);
  },

  // ---- the buttons -------------------------------------------------------------------------------------------------

  // Each into its group, in the group's order; one no group names, at the end of the last, before MORE.
  arrange(all) {
    const named = new Set(Object.values(GROUPS).flat()), by = {};
    for (const b of all) (by[b.dataset.cmd] ||= []).push(b);
    const strays = [...all].filter((b) => !named.has(b.dataset.cmd));
    for (const [name, commands] of Object.entries(GROUPS)) {
      const group = this.buttons.querySelector(`[data-group="${name}"]`);
      for (const c of commands) {
        if (c === 'more') group.append(...strays);
        group.append(...(by[c] || []));
      }
    }
    for (const b of all) {
      const key = KEYS[b.dataset.cmd];
      if (key && !this.touch) b.dataset.key = SHORT[key] || key;
      if (!b.title) b.title = this.words(b.textContent, key);
    }
    this.count = all.length;
    this.there = new Set(all.map((b) => b.dataset.cmd));
  },

  // What a button does, in the help's words: over it, for a mouse that rests there.
  words(label, key) {
    const row = HELP_TOUCH.find(([k]) => k === label) || HELP_TOUCH.find(([k]) => k.split(' ')[0] === label.split(' ')[0]);
    return row ? `${row[1][0].toUpperCase()}${row[1].slice(1)}${key && !this.touch ? ` · ${key}` : ''}` : '';
  },

  show(ctx) {
    if (!this.buttons) return;
    this.shownAt = ctx.now;
    const all = this.buttons.getElementsByTagName('button');
    if (all.length !== this.count) this.arrange([...all]);
    const { s, dock, deck, ret } = ctx.core, hands = ctx.input.hands, skipping = ctx.state.skipping;
    const waits = Math.round(s.auto) === AUTO.return && ret && [RET_PH.wait, RET_PH.depart].includes(Math.round(ret.phase));
    const offered = offers(s, { dock, deck, home: !!ret && canReturn(s, ret, deck).ok, skips: !!waits,
      stepOut: !!deck && deck.onDeck > 0.5 && Math.round(s.auto) === AUTO.off && !!ctx.core.ringAir && ctx.core.ringAir.open > 0.5, walking: !!(ctx.walk && ctx.walk.v.on) });
    const on = lit(s, hands, { dock, skipping }), five = thumbs(s, offered, { deck, hands, there: (c) => this.there.has(c), again: !!(ctx.replay && ctx.replay.button && !ctx.replay.button.hidden) });
    for (const b of all) {
      const c = b.dataset.cmd, at = c === 'more' ? five.length : five.indexOf(c);
      if (GROUPS.crew.includes(c) && b.hidden === offered.has(c)) b.hidden = !offered.has(c);   // the others are their own parts' to hide
      if (SHOWS.includes(c) && b.getAttribute('aria-pressed') !== String(on.has(c))) b.setAttribute('aria-pressed', String(on.has(c)));
      if (b.classList.contains('quick') !== at >= 0) b.classList.toggle('quick', at >= 0);
      if (at >= 0 && b.dataset.at !== String(at)) { b.dataset.at = String(at); b.style.setProperty('--at', at); }
    }
    for (const group of this.buttons.children) {
      const bare = ![...group.children].some((b) => !b.hidden && b.dataset.cmd !== 'more');
      if (group.classList.contains('bare') !== bare) group.classList.toggle('bare', bare);
    }
    const time = this.buttons.querySelector('[data-group="view"]'), warp = ctx.state.warp;
    const name = skipping ? 'VIEW, TIME · SKIPPING' : this.waiting || warp === 1 ? 'VIEW AND TIME' : warp === 0 ? 'VIEW, TIME · STOPPED' : `VIEW, TIME · ${warp}×`;
    if (time && time.dataset.name !== name) time.dataset.name = name;
  },
};
