// tv-show.js — the display on the page (orbit_show.h): SHOW, or F4, has a crew fly thrust vectoring's figures over the
// field, each with its name and a sentence, and land. It is watched as a display is: some figures from beside the runway
// with a long lens, some from behind the craft; V takes over the view. A hand on any of the flying keys, or on the
// screen's stick, takes the craft in the middle of whatever it is doing, with the same law under it. tv-figures.js has the
// words, without a browser. MIT.

import { AUTO } from './core.js';
import { add, length, scale, sub, unit } from './frames.js';
import { FIGURES, SHOW, SHOW_OUT, captionOf, handOn, lensFor, nameOf, refusedText, showStatus, standAt, startsOver, STAND_M } from './tv-figures.js';

const CSS = `
#show-caption { position: fixed; left: 50%; transform: translateX(-50%); top: calc(env(safe-area-inset-top, 0px) + 76px); max-width: min(620px, calc(100vw - 32px));
  padding: 9px 16px 11px; border-radius: 6px; background: rgba(5, 8, 13, 0.74); border: 1px solid rgba(170, 200, 230, 0.26); color: #eef3f8; text-align: center;
  font: 13.5px/1.4 var(--sans); font-variant-numeric: tabular-nums; pointer-events: none; opacity: 0; transition: opacity 0.35s; z-index: 5; }
#show-caption.shown { opacity: 1; }
#show-caption b { display: block; font: 600 21px/1.25 var(--sans); letter-spacing: 0.01em; }
#show-caption.next b { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #7cc7ff; }
/* a phone upright: the screen's width, under the readouts (place) and over the craft */
@media (pointer: coarse) and (orientation: portrait) {
  #show-caption { left: 12px; right: 12px; transform: none; max-width: none; top: 224px; padding: 5px 12px 7px; font-size: 12px; line-height: 1.35; }
  #show-caption b { font-size: 16px; }
}
/* a phone on its side: over the buttons, between the readouts, cut short for it, and the instrument */
@media (pointer: coarse) and (orientation: landscape) {
  #show-caption { top: auto; bottom: calc(env(safe-area-inset-bottom, 0px) + 136px); left: calc(50% - 40px); max-width: 330px; padding: 4px 10px 5px; font-size: 11px; line-height: 1.3; }
  #show-caption b { font-size: 14px; }
  body.captioned #readouts { max-height: 88px; box-sizing: border-box; overflow: hidden; }
}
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
    this.watching = false;
    this.refusedAt = -1;     // ms, when the last asking was refused
    this.armed = false;      // no hand has been on the stick since it began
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
      if (e.key === 'F4') { e.preventDefault(); ctx.command('show'); }
      else if (this.on(ctx) && (e.key === '=' || e.key === '+' || e.key === '-')) this.handed(ctx);   // the throttle's
    });
  },

  on: (ctx) => Math.round(ctx.core.s.auto) === AUTO.show,

  handed(ctx) {   // as Space does, and with a word on what is under the hand
    const f = nameOf(ctx.core.show.figure);
    ctx.command('crew');
    ctx.say(`Yours, in the middle of ${/^(the|two)/i.test(f) ? f.toLowerCase() : `"${f.toLowerCase()}"`}: the stick turns the craft, and ${this.touch ? 'TV' : '`'} brings it back to level flight`);
  },

  command(c, ctx) {
    if (c === 'view' && this.on(ctx) && this.seat) { this.seat = null; this.free(ctx); return false; }   // the viewer's own choice from here on
    if (c === 'hand-throttle' && this.on(ctx)) { this.handed(ctx); return true; }   // the screen's
    if (c !== 'show') return false;
    if (this.on(ctx)) { this.handed(ctx); return true; }
    if (startsOver(this.refusedAt, ctx.now)) ctx.command('reset');
    this.refusedAt = -1;
    ctx.core.auto(AUTO.show);
    if (!this.on(ctx)) { this.refusedAt = ctx.now; ctx.say(refusedText(ctx.core.show.why, this.touch)); return true; }
    this.armed = false;
    this.seat = 'field';
    this.figure = -1;
    ctx.state.view = 0;
    if (ctx.state.warp !== 1) { ctx.state.warp = 1; ctx.state.debt = 0; }
    return true;
  },

  place() {   // on a phone upright, just under the readouts, as many lines of them as there are
    const over = window.innerHeight > window.innerWidth ? document.getElementById('readouts')?.getBoundingClientRect().bottom : 0;
    const top = over > 0 ? `${(over + 6).toFixed(0)}px` : '';
    if (this.box.style.top !== top) this.box.style.top = top;
  },

  free(ctx) {   // the page's own lens again
    if (!this.lens) return;
    ctx.camera.fov = this.wide;
    ctx.camera.updateProjectionMatrix();
    this.lens = 0;
  },

  // Whether it is watched from the field now. Each figure has its own seat, taken as it begins: the craft brought to the next
  // is seen from the last one's.
  fromTheField(ctx) {
    const w = ctx.core.show, f = Math.round(w.figure);
    if (!this.on(ctx)) { this.seat = null; this.figure = -1; return false; }
    if (this.seat && f !== this.figure && w.setting < 0.5) { this.figure = f; this.seat = (FIGURES[f] || { from: 'chase' }).from; }
    return this.seat === 'field' && ctx.VIEWS[ctx.state.view] === 'chase';
  },

  // By the runway, standing still, looking at the craft: the eye, before anything is drawn from it.
  pose(ctx, base, { P, up }) {
    this.watching = this.fromTheField(ctx);
    if (!this.watching) return null;
    const [e, n] = standAt(ctx.core.show), up0 = unit([e, n, ctx.RE]), ground = scale(up0, ctx.RE + STAND_M.height), eye = [ground[0], ground[1], ground[2] - ctx.RE];
    this.distance = length(sub(P, eye));
    return { eye, target: add(P, scale(up, 1)), up: up0 };
  },

  update(ctx) {
    if (this.on(ctx)) {   // a hand on the stick has the craft; one that was there when it began, once it has let go
      if (!handOn(ctx.input.hands)) this.armed = true;
      else if (this.armed) this.handed(ctx);
    }
    const s = ctx.s, on = this.on(ctx), w = ctx.core.show;
    if (this.button) this.button.setAttribute('aria-pressed', String(on));
    const caption = on && !(s.crashed > 0) ? captionOf(s, ctx.core.tv, w) : null;
    this.box.classList.toggle('shown', !!caption);
    document.body.classList.toggle('captioned', !!caption);
    if (caption) {
      const [title, text] = this.box.children;
      this.box.classList.toggle('next', w.setting > 0.5);
      if (title.textContent !== caption.title) title.textContent = caption.title;
      if (text.textContent !== caption.text) text.textContent = caption.text;
      if (this.touch) this.place();
    }
    if (!this.watching) { this.free(ctx); return; }
    // the long lens on the craft, a hand on its zoom; here and not with the eye, for the telescope and the sound barrier's view
    // each put the page's lens back before this
    const camera = ctx.camera, want = lensFor(this.distance);
    if (!this.lens) { this.wide = camera.fov; this.lens = want; }
    this.lens += (want - this.lens) * Math.min(1, 2.5 * Math.min(0.1, ctx.dt || 0.016));
    camera.fov = this.lens;
    camera.updateProjectionMatrix();
  },

  status(ctx) { return showStatus(ctx.s, ctx.core.show, this.touch); },
};

export { SHOW };
