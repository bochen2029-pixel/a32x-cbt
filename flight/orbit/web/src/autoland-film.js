// autoland-film.js — the landing's replay on the page. While an approach is flown its readouts go on a tape
// (autoland-replay.js); REPLAY, or Shift-V, once it is down, plays the film cut from it: the core stands still, and the tape
// is written over its readouts each frame, so that everything the page draws and sounds from them, it does again. V goes on to
// the next camera, and any other key, or a tap, back to the craft where it stands. MIT.

import { Flown } from './autoland-score.js';
import { AFTER_S, Tape, craftIn, cutFilm, filmAt, lensOn } from './autoland-replay.js';
import { HAND_KEYS } from './tour.js';

const CSS = `
#al-film { position: absolute; inset: 0; pointer-events: none; opacity: 0; visibility: hidden; transition: opacity 0.35s, visibility 0s 0.35s; z-index: 6; }
#al-film::before, #al-film .foot { content: ""; position: absolute; left: 0; right: 0; height: max(46px, 8.5vh); background: #000; }
#al-film::before { top: 0; }
#al-film .foot { bottom: 0; display: flex; align-items: center; gap: 14px; padding: 0 22px; box-sizing: border-box; font: 600 12px/1 var(--sans); letter-spacing: 0.1em; color: #eef3f8; }
#al-film .foot i { width: 8px; height: 8px; border-radius: 50%; background: #ff7ad9; animation: al-film-on 1.6s infinite; }
#al-film .foot span { color: #9fb0c2; }
#al-film .foot em { margin-left: auto; font: 400 12px/1 var(--sans); letter-spacing: 0; color: #9fb0c2; }
#al-film .bar { position: absolute; left: 0; top: -2px; height: 2px; width: 100%; transform-origin: 0 0; background: #ff7ad9; }
@keyframes al-film-on { 50% { opacity: 0.25; } }
@media (max-width: 560px) { #al-film .foot { gap: 9px; padding: 0 14px; } #al-film .foot em { font-size: 11px; } }
body.replay #al-film { opacity: 1; visibility: visible; transition: opacity 0.35s; pointer-events: auto; }
body.replay :is(#top, #readouts, #buttons, #touch, #say, #autoland-panel, #deck-approach, #fpm, #target, #help, #tour-caption, #al-pad, #al-way, #al-fd) { display: none !important; }
#btn-film { position: absolute; right: 12px; bottom: 9px; padding: 6px 12px; border-radius: 6px; border: 1px solid rgba(255, 122, 217, 0.6); background: rgba(255, 122, 217, 0.12); color: #ffd9f3; font: 600 11px/1 var(--sans); letter-spacing: 0.08em;
  cursor: pointer; pointer-events: auto; display: none; }
#btn-film:hover { background: rgba(255, 122, 217, 0.24); }
#btn-film:focus-visible { outline: 2px solid var(--vector); outline-offset: 2px; }
`;

export class Film {
  // path: the gates in the sky, which light again as they are flown again; card: the score's, which has the button.
  constructor(ctx, path, card) {
    this.tape = new Tape();
    this.path = path;
    this.on = false;
    this.film = null;
    this.gates = new Flown();
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    this.el = document.createElement('div');
    this.el.id = 'al-film';
    this.el.innerHTML = '<div class="foot"><div class="bar"></div><i></i>REPLAY<span></span><em></em></div>';
    document.getElementById('hud').appendChild(this.el);
    [this.bar, this.name, this.hint] = ['.bar', 'span', 'em'].map((q) => this.el.querySelector(q));
    this.hint.textContent = this.touch ? 'a tap: back' : 'V: the next camera · any key: back';
    this.button = document.createElement('button');
    Object.assign(this.button, { type: 'button', id: 'btn-film', textContent: 'REPLAY', title: 'The landing again, from the bridge, the wing, a gate and the pad (Shift-V)' });
    this.button.dataset.cmd = 'film';
    this.button.addEventListener('click', (e) => { ctx.input.commands.push('film'); e.stopPropagation(); });
    card.appendChild(this.button);
    this.el.addEventListener('pointerdown', (e) => { if (this.on) { this.end(ctx); e.stopPropagation(); } });
    window.addEventListener('keydown', (e) => { if (this.on && !e.repeat && (e.key === 'Escape' || HAND_KEYS.has(e.key.length === 1 ? e.key.toLowerCase() : e.key))) this.end(ctx); });
    const core = ctx.core, read = core.read.bind(core);
    core.read = () => { read(); if (this.on) this.tape.put(this.now.t, core); return core.s; };
  }

  // Kept while the approach is flown (flying) and a few seconds after its touch. fresh: a new approach begins.
  take(ctx, flying, fresh) {
    if (this.on || (ctx.replay && ctx.replay.playing)) return;   // the other replay's readouts are no flight: its time going back began this tape anew
    if (fresh) { this.tape.clear(); this.film = null; }
    const { tape } = this, touch = tape.touch;
    if (flying || (ctx.core.deck.onDeck > 0.5 && tape.length > 0 && (touch === null || ctx.core.s.t < touch + AFTER_S + 0.5))) { tape.take(ctx.core); this.film = null; }
  }

  // Whether there is a landing to show: a film can be cut.
  ready() { if (!this.film) this.film = cutFilm(this.tape, { calm: this.calm }); return !!this.film; }

  start(ctx) {
    if (!this.ready()) return false;
    Object.assign(this, { on: true, clock: 0, now: filmAt(this.film, 0), view: ctx.state.view });
    ctx.state.view = 0;   // the craft is hidden in the cockpit's
    this.path.fresh();
    this.gates.fresh();
    document.body.classList.add('replay');
    ctx.core.read();
    return true;
  }

  end(ctx) {
    if (!this.on) return;
    this.on = false;
    ctx.state.view = this.view;
    document.body.classList.remove('replay');
    ctx.core.read();   // the craft where it stands
  }

  // A command while it plays: V is the next camera's, what only changes the page is the page's, and any other ends it and is
  // done with: whoever presses Space to leave a film has not asked for the controls.
  command(c, ctx) {
    if (c === 'sound' || c === 'quality') return false;
    const next = c === 'view' ? this.film.shots[this.now.i + 1] : null;
    if (next) this.clock = next.at;
    else this.end(ctx);
    return true;
  }

  // The eye, from the craft as the tape has it now (P its place, axes its body's, F ringFrame's of the readouts), on a screen
  // of this shape.
  pose(F, P, axes, aspect) {
    const e = this.now.shot.eye(craftIn(F, P, axes), this.film.pad);
    return { eye: F.point(e.eye), target: F.point(e.target), up: F.fromRing(e.up), fov: lensOn(e.fov, aspect) };
  }

  // Each frame it plays: the clock on, the gates lit as they are gone through, the words.
  tick(ctx, dt) {
    for (const g of this.gates.see(ctx.core.autoland)) this.path.light(g.i, g.ok ? 1 : 2);
    this.clock += dt;
    const now = filmAt(this.film, this.clock);
    if (!now) { this.end(ctx); return; }
    this.now = now;
    this.name.textContent = now.shot.name;
    this.bar.style.transform = `scaleX(${(this.clock / this.film.length).toFixed(4)})`;
  }
}
