// tv-show.js — the display on the page (orbit_show.h): SHOW, or F4, has a crew fly thrust vectoring's figures over the
// field, each with its name and a sentence, and land. It is watched as a display is: some figures from beside the runway
// with a long lens, some from behind the craft; V takes over the view. A hand on any of the flying keys, or on the
// screen's stick, takes the craft in the middle of whatever it is doing, with the same law under it. tv-figures.js has the
// words, without a browser. MIT.

import * as THREE from 'three';
import { AUTO } from './core.js';
import { add, scale, sub, three, unit } from './frames.js';
import { FIGURES, SHOW, SHOW_OUT, captionOf, lensFor, nameOf, refusedText, showStatus, standAt, STAND_M } from './tv-figures.js';

const FLYING_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', '=', '+', '-', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);   // held, not pressed (input.js)

const CSS = `
#show-caption { position: fixed; left: 50%; transform: translateX(-50%); top: calc(env(safe-area-inset-top, 0px) + 76px); max-width: min(620px, calc(100vw - 32px));
  padding: 9px 16px 11px; border-radius: 6px; background: rgba(5, 8, 13, 0.74); border: 1px solid rgba(170, 200, 230, 0.26); color: #eef3f8; text-align: center;
  font: 13.5px/1.4 var(--sans); font-variant-numeric: tabular-nums; pointer-events: none; opacity: 0; transition: opacity 0.35s; z-index: 5; }
#show-caption.shown { opacity: 1; }
#show-caption b { display: block; font: 600 21px/1.25 var(--sans); letter-spacing: 0.01em; }
#show-caption.next b { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #7cc7ff; }
@media (pointer: coarse) { #show-caption { top: auto; bottom: calc(env(safe-area-inset-bottom, 0px) + 300px); } }
@media (prefers-reduced-motion: reduce) { #show-caption { transition: none; } }
#buttons button[data-cmd="show"][aria-pressed="true"] { border-color: #7cc7ff; color: #7cc7ff; }
`;

export const showing = {
  name: 'show',

  init(ctx) {
    ctx.core.addBlock('show', '_oc_show_out', '_oc_show_out_len', SHOW_OUT);
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.append(style);
    this.box = document.createElement('div');
    this.box.id = 'show-caption';
    this.box.setAttribute('aria-live', 'polite');
    this.box.append(document.createElement('b'), document.createElement('span'));
    document.body.append(this.box);
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.seat = null;        // where it is watched from: 'field', 'chase', or null once the viewer has chosen a view
    this.figure = -1;
    this.lens = 0;
    this.asked = false;      // the last asking was refused: the next starts from the runway
    const beside = document.getElementById('btn-tv'), buttons = document.getElementById('buttons');
    if (buttons) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-show';
      b.dataset.cmd = 'show';
      b.textContent = 'SHOW';
      b.title = 'The display: thrust vectoring\'s figures over the field, and a landing (F4)';
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', (e) => { ctx.command('show'); e.stopPropagation(); });
      (beside ? beside.parentNode : buttons).insertBefore(b, beside ? beside.nextSibling : null);
      this.button = b;
    }
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target && e.target.tagName === 'INPUT')) return;
      if (e.key === 'F4') { e.preventDefault(); ctx.command('show'); return; }
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (this.on(ctx) && FLYING_KEYS.has(k)) this.handed(ctx);
    });
    const stick = document.getElementById('stick');
    if (stick) stick.addEventListener('pointerdown', () => { if (this.on(ctx)) this.handed(ctx); });
  },

  on: (ctx) => Math.round(ctx.core.s.auto) === AUTO.show,

  handed(ctx) {   // as Space does, and with a word on what is under the hand
    const f = nameOf(ctx.core.show.figure);
    ctx.command('crew');
    ctx.say(`Yours, in the middle of ${/^(the|two)/i.test(f) ? f.toLowerCase() : `"${f.toLowerCase()}"`}: the stick turns the craft, and ${this.touch ? 'TV' : '`'} brings it back to level flight`);
  },

  command(c, ctx) {
    if (c === 'view' && this.on(ctx) && this.seat) { this.seat = null; this.free(ctx); return false; }   // the viewer's own choice from here on
    if (c !== 'show') return false;
    if (this.on(ctx)) { this.handed(ctx); return true; }
    if (this.asked) { this.asked = false; ctx.command('reset'); }
    ctx.core.auto(AUTO.show);
    if (!this.on(ctx)) { this.asked = true; ctx.say(refusedText(ctx.core.show.why, this.touch)); return true; }
    this.asked = false;
    this.seat = 'field';
    this.figure = -1;
    ctx.state.view = 0;
    if (ctx.state.warp !== 1) { ctx.state.warp = 1; ctx.state.debt = 0; }
    ctx.say(`The display: ${ctx.core.show.of.toFixed(0)} figures over the field, and a landing`);
    return true;
  },

  free(ctx) {   // the page's own lens again
    if (!this.lens) return;
    ctx.camera.fov = this.wide;
    ctx.camera.updateProjectionMatrix();
    this.lens = 0;
  },

  update(ctx) {
    const s = ctx.s, on = this.on(ctx), w = ctx.core.show, f = Math.round(w.figure);
    if (this.button) this.button.setAttribute('aria-pressed', String(on));
    const caption = on && !(s.crashed > 0) ? captionOf(s, ctx.core.tv, w) : null;
    this.box.classList.toggle('shown', !!caption);
    if (caption) {
      const [title, text] = this.box.children;
      this.box.classList.toggle('next', w.setting > 0.5);
      if (title.textContent !== caption.title) title.textContent = caption.title;
      if (text.textContent !== caption.text) text.textContent = caption.text;
    }
    if (!on) { this.free(ctx); this.seat = null; this.figure = -1; return; }
    // each figure from its own seat, taken as it begins; the craft brought to the next is seen from the last one's
    if (this.seat && f !== this.figure && w.setting < 0.5) { this.figure = f; this.seat = (FIGURES[f] || { from: 'chase' }).from; }
    if (this.seat === 'field' && ctx.VIEWS[ctx.state.view] === 'chase') this.watch(ctx, w); else this.free(ctx);
  },

  // By the runway: standing still, the long lens on the craft.
  watch(ctx, w) {
    const [e, n] = standAt(w), up0 = unit([e, n, ctx.RE]), ground = scale(up0, ctx.RE + STAND_M.height), eye = [ground[0], ground[1], ground[2] - ctx.RE];
    const to = sub(ctx.P, eye), distance = Math.hypot(...to), camera = ctx.camera;
    if (!this.lens) { this.wide = camera.fov; this.lens = lensFor(distance); }
    this.lens += (lensFor(distance) - this.lens) * Math.min(1, 2.5 * Math.min(0.1, ctx.dt || 0.016));   // a hand on the zoom, not a cut
    const shift = three(sub(ctx.cam, eye));
    for (const o of [ctx.craft.group, ctx.ring.group, ctx.airport.group]) o.position.add(new THREE.Vector3(...shift));
    ctx.cam = eye;
    ctx.rel = (p) => three(sub(p, eye));
    camera.fov = this.lens;
    camera.updateProjectionMatrix();
    camera.up.set(...three(up0));
    camera.lookAt(new THREE.Vector3(...ctx.rel(add(ctx.P, scale(up0, 1)))));
    camera.updateMatrixWorld();
  },

  status(ctx) { return showStatus(ctx.s, ctx.core.show, this.touch); },
};

export { SHOW };
