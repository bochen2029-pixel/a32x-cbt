// scenes.js — start points on the page (orbit_scene.h): places worth flying from, one press away. START AT, or \, opens
// the menu: a card for each, its picture drawn by code (scenes-art.js), its two sentences and what to press first
// (scenes-cards.js). A click, a tap or its number goes there, at once. ?scene=<name> in the address starts there, and
// starting again (Backspace, RESTART) goes back to the start point last chosen. The flight waits while the menu is open.
// MIT.

import { CARDS, SCENE, cardOf, handsFor, reachesOrbit, sceneAsked, sceneNames } from './scenes-cards.js';
import { drawArt } from './scenes-art.js';
import { ret } from './return-view.js';
import { tour } from './tour.js';

export { SCENE } from './scenes-cards.js';

const nameOf = (scene) => Object.keys(SCENE).find((k) => SCENE[k] === scene);
const keyOf = (i) => String((i + 1) % 10);   // the cards' keys, in their order: 1 to 9, then 0

const CSS = `
  #scenes { position: fixed; inset: 0; z-index: 7; display: none; pointer-events: auto; align-items: center; justify-content: center;
    padding: calc(12px + env(safe-area-inset-top, 0px)) calc(12px + env(safe-area-inset-right, 0px)) calc(12px + env(safe-area-inset-bottom, 0px)) calc(12px + env(safe-area-inset-left, 0px));
    background: rgba(2, 4, 8, 0.62); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px); }
  #scenes.shown { display: flex; }
  #scenes .panel { width: 100%; max-width: 1240px; max-height: 100%; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: thin; }
  #scenes header { display: flex; align-items: baseline; gap: 14px; margin: 0 2px 10px; }
  #scenes h2 { margin: 0; font: 600 15px/1.3 var(--mono); letter-spacing: 0.1em; color: var(--ink); }
  #scenes header p { margin: 0; flex: 1; color: var(--dim); font-size: 12.5px; }
  #scenes .close { flex: none; font: 600 11px/1 var(--sans); letter-spacing: 0.06em; color: var(--ink); background: var(--glass); border: 1px solid var(--line);
    border-radius: 5px; padding: 9px 12px; cursor: pointer; }
  #scenes .cards { display: grid; gap: 10px; grid-template-columns: repeat(5, minmax(0, 1fr)); }
  #scenes .card { display: flex; flex-direction: column; text-align: left; padding: 0; overflow: hidden; color: var(--ink); background: rgba(9, 13, 20, 0.94);
    border: 1px solid var(--line); border-radius: 7px; cursor: pointer; font: 12px/1.38 var(--sans); }
  #scenes .card:hover { border-color: rgba(124, 199, 255, 0.75); background: rgba(16, 23, 34, 0.96); }
  #scenes .card:focus-visible, #scenes .close:focus-visible { outline: 2px solid var(--vector); outline-offset: 1px; }
  #scenes .card.here { border-color: var(--target); }
  #scenes .pic { position: relative; flex: none; display: block; aspect-ratio: 16 / 7; background: #05080d; }
  #scenes .pic canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  #scenes .pic i { position: absolute; left: 7px; top: 7px; min-width: 17px; padding: 3px 0; text-align: center; font: 600 11px/1 var(--mono); font-style: normal; color: var(--ink);
    background: rgba(4, 7, 12, 0.72); border: 1px solid rgba(200, 220, 240, 0.35); border-radius: 4px; }
  #scenes .words { display: flex; flex-direction: column; flex: 1; gap: 4px; padding: 7px 10px 8px; }
  #scenes .words b { font: 600 13.5px/1.25 var(--sans); }
  #scenes .words small { font: 11px/1.3 var(--mono); color: var(--target); }
  #scenes .words span.text { color: #c6d0db; }
  #scenes .press { margin-top: auto; padding-top: 5px; display: grid; grid-template-columns: auto 1fr; gap: 3px 7px; align-items: baseline; border-top: 1px solid rgba(170, 200, 230, 0.14); }
  #scenes .press kbd { justify-self: start; font: 600 10.5px/1.2 var(--mono); color: var(--vector); border: 1px solid rgba(124, 199, 255, 0.4); border-radius: 3px; padding: 1px 4px; white-space: nowrap; }
  #scenes .press em { font-style: normal; font-size: 11.5px; color: var(--dim); }
  #scenes .press > :nth-child(-n + 2) { color: var(--ink); }
  #scenes .card:disabled { cursor: default; opacity: 0.55; border-style: dashed; }
  @media (min-width: 1700px) and (min-height: 880px) { #scenes .panel { max-width: 1560px; } #scenes .card { font-size: 13.5px; } #scenes .words b { font-size: 15.5px; }
    #scenes .words small, #scenes .press em { font-size: 12.5px; } #scenes .press kbd { font-size: 11.5px; } }
  @media (max-width: 1080px) { #scenes .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } #scenes.shown { align-items: flex-start; } }
  @media (max-width: 640px) {   /* a phone: one under another, the picture beside the words */
    #scenes header { flex-wrap: wrap; gap: 4px 12px; }
    #scenes header p { order: 3; flex-basis: 100%; }
    #scenes h2 { flex: 1; }
    #scenes .cards { grid-template-columns: minmax(0, 1fr); gap: 8px; }
    /* the picture in the corner and the words round it */
    #scenes .card { display: block; }
    #scenes .pic { float: left; width: 37%; aspect-ratio: 1.22; margin: 0 10px 4px 0; border-bottom-right-radius: 6px; overflow: hidden; }
    #scenes .pic i { display: none; }
    #scenes .words, #scenes .words > * { display: block; }
    #scenes .words { padding: 9px 10px 10px; font-size: 12.5px; }
    #scenes .words > * + * { margin-top: 3px; }
    #scenes .words .press { display: grid; clear: left; margin-top: 7px; padding-top: 7px; gap: 5px 8px; }
  }
`;

export const scenes = {
  name: 'scenes',
  current: SCENE.runway,   // where the flight began, and where starting again goes back to
  placing: false,
  open: false,

  init(ctx) {
    this.ctx = ctx;
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.build(ctx);
    const asked = sceneAsked(location.search);
    if (asked === null) ctx.say(`No start point called ${new URLSearchParams(location.search).get('scene')}: there are ${sceneNames()}`);
    else if (asked !== undefined) this.go(ctx, asked, { fresh: true });
  },

  // ---- going there -------------------------------------------------------------------------------------------------

  // Put the craft in a scene; true if there is one. The page is put as a new flight has it first (what each part keeps of
  // the last flight, the telescope, the hands, the time), unless it is new already (fresh, at the start).
  go(ctx, scene, { fresh = false } = {}) {
    const card = cardOf(scene), core = ctx.core;
    if (!fresh) {
      if (ctx.walk && ctx.walk.v.on) ctx.walk.stop(null);
      this.placing = true;
      try { ctx.command('reset'); } finally { this.placing = false; }
    }
    const there = core.m._oc_scene(scene) === 1;
    core.read();
    this.current = there ? scene : SCENE.runway;
    if (!there) { ctx.say(`${card ? card.name : 'That start point'}: not built yet`); return false; }
    Object.assign(ctx.input.hands, handsFor(core.s, core.deck, ctx.SAS));
    Object.assign(ctx.state, { warp: 1, debt: 0, skipping: false, heading: null, flier: undefined, view: Math.max(0, ctx.VIEWS.indexOf(card.view)) });
    Object.assign(ctx.input.look, card.look);
    // CREW, from a pilot on the way home, is the crew flying home (return-view.js, homewardNext)
    Object.assign(ret, { homeward: !!card.homeward, homePhase: 0, lastT: core.s.t, skipping: false, announce: false });
    document.getElementById('help')?.classList.remove('shown');
    ctx.say(card.say);
    return true;
  },

  command(c, ctx) {
    if (c === 'scenes') { this.show(ctx, !this.open); return true; }
    if (c.startsWith('scene-')) {
      const scene = Object.hasOwn(SCENE, c.slice(6)) ? SCENE[c.slice(6)] : undefined;
      this.show(ctx, false);
      if (scene === undefined) ctx.say(`No start point called ${c.slice(6)}`);
      else this.go(ctx, scene);
      return true;
    }
    // TO ORBIT with too little in the tank to get there: said, rather than flown until it is dry and falls
    if (c === 'orbit' && ctx.core.s.peri < 150000 && ctx.core.s.crashed === 0 && !(ctx.core.deck && ctx.core.deck.onDeck > 0.5) && !reachesOrbit(ctx.core.s)) {
      ctx.say(`${(ctx.core.s.prop / 1000).toFixed(1)} t of propellant will not reach orbit from here: ${this.touch ? 'RETURN' : 'R'} flies home`);
      return true;
    }
    // start again: at the start point the flight began from; the tour's own restart is the runway's
    if (c === 'reset' && !this.placing) {
      if (tour.issuing || this.current === SCENE.runway) { this.current = SCENE.runway; return false; }
      this.go(ctx, this.current);
      return true;
    }
    return false;
  },

  // ---- the menu ----------------------------------------------------------------------------------------------------

  build(ctx) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
    this.cards = CARDS.map((card, i) => {
      const canvas = el('canvas', { width: 1, height: 1 });
      canvas.setAttribute('aria-hidden', 'true');
      const press = card.press.filter((p) => !this.touch || p.touch).flatMap((p) => [el('kbd', { textContent: this.touch ? p.touch : p.key }), el('em', { textContent: (this.touch && p.doesTouch) || p.does })]);
      const b = el('button', { type: 'button', className: 'card' },
        el('span', { className: 'pic' }, canvas, el('i', { textContent: keyOf(i) })),
        el('span', { className: 'words' }, el('b', { textContent: card.name }), el('small', { textContent: card.where }), el('span', { className: 'text', textContent: card.text }),
          el('span', { className: 'press' }, ...press)));
      b.dataset.scene = nameOf(card.scene);
      b.disabled = card.built === false;
      if (b.disabled) b.title = 'Not built yet';
      b.addEventListener('click', (e) => { e.stopPropagation(); ctx.input.commands.push(`scene-${nameOf(card.scene)}`); });
      return { button: b, canvas };
    });
    const close = el('button', { type: 'button', className: 'close', textContent: this.touch ? 'CLOSE' : 'CLOSE · Esc' });
    close.addEventListener('click', (e) => { e.stopPropagation(); ctx.input.commands.push('scenes'); });
    this.box = el('div', { id: 'scenes' }, el('div', { className: 'panel' },
      el('header', {}, el('h2', { textContent: 'START AT' }),
        el('p', { textContent: this.touch ? 'Tap one and the flight begins again there. RESTART comes back to it.' : 'Press its number, or click. The flight begins again there; Backspace comes back to it.' }), close),
      el('div', { className: 'cards' }, ...this.cards.map((c) => c.button))));
    this.box.setAttribute('role', 'dialog');
    this.box.setAttribute('aria-modal', 'true');
    this.box.setAttribute('aria-label', 'Start at');
    this.box.addEventListener('click', (e) => { if (e.target === this.box) ctx.input.commands.push('scenes'); });   // beside the panel
    this.box.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    document.getElementById('hud').append(this.box);

    const grid = document.getElementById('buttons');
    if (grid) {
      const b = el('button', { type: 'button', id: 'btn-scenes', className: 'quick', textContent: 'START AT' });
      b.dataset.cmd = 'scenes';
      b.addEventListener('click', (e) => { ctx.input.commands.push('scenes'); e.stopPropagation(); });
      const first = grid.querySelector('.group') || grid;
      first.insertBefore(b, first.children[1] || null);
    }
    // While it is open the keys are the menu's, ahead of the flight's (input.js) and of the other parts' own.
    window.addEventListener('keydown', (e) => { if (this.open) this.key(ctx, e); }, true);
    window.addEventListener('resize', () => { if (this.open) this.draw(); });
  },

  key(ctx, e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = this.cards.findIndex((c) => c.button === document.activeElement), across = this.across();
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across }[e.key];
    const pick = /^[0-9]$/.test(e.key) ? (Number(e.key) + 9) % 10 : -1;
    e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.key === '\\') { e.preventDefault(); if (!e.repeat) ctx.input.commands.push('scenes'); }
    else if (move) {
      e.preventDefault();
      let to = at < 0 ? 0 : at + move;
      while (this.cards[to] && this.cards[to].button.disabled) to += move;   // over a card not built yet
      if (this.cards[to]) this.cards[to].button.focus();
    } else if (pick >= 0 && !e.repeat) { e.preventDefault(); this.cards[pick].button.click(); }
    else if (e.key === 'Backspace') e.preventDefault();
  },

  // how many cards stand side by side, for the arrows
  across() {
    const tops = this.cards.map((c) => c.button.offsetTop);
    return Math.max(1, tops.filter((t) => t === tops[0]).length);
  },

  show(ctx, on) {
    if (on === this.open) return;
    this.open = on;
    this.box.classList.toggle('shown', on);
    if (on) {
      this.warp = ctx.state.warp;      // the flight waits
      ctx.state.warp = 0;
      ctx.input.held.clear();
      this.cards.forEach((c, i) => c.button.classList.toggle('here', CARDS[i].scene === this.current));
      this.draw();
      const here = this.cards[CARDS.findIndex((c) => c.scene === this.current)];
      if (!this.touch) here?.button.focus({ preventScroll: true });
    } else {
      ctx.state.warp = this.warp || 1;
      ctx.state.debt = 0;
      if (this.box.contains(document.activeElement)) document.activeElement.blur();
    }
  },

  // The pictures, at the size they show, drawn when first seen and when that size changes.
  draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cards.forEach(({ canvas }, i) => {
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (w < 8 || h < 8 || (canvas.width === w && canvas.height === h)) return;
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      if (g) drawArt(nameOf(CARDS[i].scene), g, w, h);
    });
  },
};
