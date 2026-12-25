// replay-view.js — the last landing, or docking, shown again on the page: REPLAY, or [, once there has been one. replay.js has
// the tape and the cameras; this keeps the tape as the flight goes, and plays it: the core stands still, not a step taken,
// and hands the page the tape's readouts in place of its own, so everything the page draws and sounds is as it was. Any key,
// or a tap, goes back to the flight as it stood: the hands, the time, the view. MIT.

import { AFTER, BEFORE, Tape, camera, lastTouch, markOf, shotsOf, told } from './replay.js';
import { fd } from './fd-view.js';
import { ret } from './return-view.js';

const CSS = `
  body.replaying #hud > :not(#replay), body.replaying #tour-caption, body.replaying #status:not(.failed) { visibility: hidden !important; }
  #replay { position: fixed; inset: 0; display: none; pointer-events: none; }
  body.replaying #replay { display: block; }
  #replay::before, #replay::after { content: ""; position: absolute; left: 0; right: 0; height: 8.5vh; background: #000; }
  #replay::before { top: 0; } #replay::after { bottom: 0; }
  #replay p { position: absolute; left: calc(18px + env(safe-area-inset-left, 0px)); bottom: calc(8.5vh + 14px); margin: 0; max-width: calc(100vw - 36px); font: 500 15px/1.4 var(--sans); color: #fff; text-shadow: 0 1px 8px rgba(0, 0, 0, 0.9), 0 0 2px #000; }
  #replay p b { display: inline-block; margin-right: 9px; font: 600 12px/1.35 var(--mono); letter-spacing: 0.1em; color: #06080c; background: var(--target); border-radius: 3px; padding: 1px 7px; }
  #replay p i { display: block; font: 12.5px/1.5 var(--sans); font-style: normal; color: #cdd8e4; }
  #replay span { position: absolute; right: calc(18px + env(safe-area-inset-right, 0px)); bottom: calc(8.5vh + 14px); font: 600 12px/1.4 var(--mono); color: #fff; text-shadow: 0 1px 6px #000; }
  @media (max-width: 560px) { #replay p { font-size: 13.5px; } #replay span { bottom: auto; top: calc(8.5vh + 10px); } }
`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

const OFFERED = 60;   // s after a touch that it is spoken of: with time run on, the words came on the way home, a quarter of an hour late

export const replay = {
  name: 'replay',
  tape: null,
  touch: null,      // the last there was: { kind, t }
  told: 0,          // the touch already offered
  playing: null,    // { clip, shots, i, t, mark, kind, touch, was }

  init(ctx) {
    this.ctx = ctx;
    ctx.replay = this;   // for the page's tests
    this.phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    document.head.append(el('style', { textContent: CSS }));
    this.box = el('div', { id: 'replay' }, el('p', {}, el('b', { textContent: 'REPLAY' }), (this.what = document.createTextNode('')), (this.back = el('i'))), (this.pace = el('span')));
    document.getElementById('hud').append(this.box);
    this.back.textContent = this.phone ? 'A tap goes back to the flight' : 'Any key goes back to the flight';
    const grid = document.getElementById('buttons');
    if (grid) {
      const b = el('button', { type: 'button', id: 'btn-replay', textContent: 'REPLAY', hidden: true });
      b.dataset.cmd = 'replay';
      b.addEventListener('click', (e) => { ctx.input.commands.push('replay'); e.stopPropagation(); });
      (grid.querySelector('.group') || grid).append(b);
      this.button = b;
    }
    // [ asks for it; while it plays any key ends it, ahead of the flight's keys, and does nothing else
    window.addEventListener('keydown', (e) => {
      if (this.playing) {
        if (['Shift', 'Control', 'Alt', 'Meta', 'F2'].includes(e.key)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.stop();
      } else if (e.key === '[' && !e.repeat && !(e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) && !document.body.classList.contains('walking')) ctx.input.commands.push('replay');
    }, true);
    window.addEventListener('pointerdown', (e) => { if (this.playing) { e.preventDefault(); e.stopImmediatePropagation(); this.stop(); } }, true);
  },

  command(c, ctx) {
    if (this.playing) { this.stop(); return true; }   // a stick's button, or anyone's: back to the flight, and no more than that
    if (c !== 'replay') return false;
    if (!this.start(ctx)) ctx.say(`Nothing to show again yet: ${this.phone ? 'REPLAY' : '['} is for a landing just made, on 17C or the deck, or a docking`);
    return true;
  },

  // ---- keeping ------------------------------------------------------------------------------------------------------

  update(ctx) {
    if (this.playing) {   // the lens, set after those that set it for the page (the sound barrier's camera)
      if (ctx.camera.fov !== this.playing.fov) { ctx.camera.fov = this.playing.fov; ctx.camera.updateProjectionMatrix(); }
      return;
    }
    // Back from a replay ended before its touch, the other parts see the craft down and take it for news: what they say and do
    // to the hands (deck-view.js shuts the throttle to the hold's middle) was said and done when it was.
    if (this.settle) {
      Object.assign(ctx.input.hands, this.settle);
      this.settle = null;
      document.getElementById('say').textContent = '';
    }
    if (ctx.autoland && ctx.autoland.film && ctx.autoland.film.on) return;   // the approach's film has the readouts: what they say is past, and no landing of this moment's
    const core = ctx.core, s = core.s;
    this.tape ||= new Tape(core);
    this.tape.keep(core);
    const touch = lastTouch(core);
    if (!touch || touch.t > s.t || !(this.touch && this.touch.t === touch.t ? this.touch.clip || this.tape.saw(touch.t) : this.tape.saw(touch.t))) this.touch = null;
    else if (!this.touch || touch.t !== this.touch.t) this.touch = { ...touch, clip: null };
    // the touch and what came after it kept apart from the tape, which wears on
    if (this.touch && !this.touch.clip && s.t > this.touch.t + AFTER + 0.5) this.touch.clip = this.tape.cut(this.touch.t - BEFORE, this.touch.t + AFTER + 0.5);
    const there = !!this.touch && (!!this.touch.clip || s.t > this.touch.t + 1.5);
    if (this.button && this.button.hidden === there) this.button.hidden = !there;
    if (there && this.touch.clip && this.told !== this.touch.t && ctx.state.warp === 1 && s.t < this.touch.t + OFFERED) {
      this.told = this.touch.t;
      if (!document.querySelector('#tour-caption.shown') && !document.body.classList.contains('tasked')) ctx.say(`${this.phone ? 'REPLAY' : '['} shows that again, from outside`);
    }
  },

  // ---- playing ------------------------------------------------------------------------------------------------------

  start(ctx) {
    const core = ctx.core, touch = this.touch, clip = touch && (touch.clip || this.tape.cut(touch.t - BEFORE, touch.t + AFTER + 0.5));
    if (!clip || touch.t <= clip.from || touch.t >= clip.to) return false;
    const shots = shotsOf(touch.kind, touch.t, clip);
    if (!shots.length) return false;
    const { state, input } = ctx;
    this.what.textContent = told(touch.kind, core);
    this.playing = {
      clip, shots, i: 0, t: shots[0].from, kind: touch.kind, touch: touch.t,
      was: { state: { warp: state.warp, view: state.view, heading: state.heading, flier: state.flier }, hands: { ...input.hands }, look: { ...input.look }, fov: ctx.camera.fov, home: { homeward: ret.homeward, homePhase: ret.homePhase, lastT: ret.lastT } },
    };
    // the core gives the tape's readouts while it plays: a step of none (slow, below) reads them, and so does anyone who asks
    this.playing.read = Object.prototype.hasOwnProperty.call(core, 'read') ? core.read : null;   // the approach's film has its own hand on it (autoland-film.js)
    core.read = () => clip.at(this.playing.t, core).s;
    clip.at(touch.t - 0.2, core);
    const before = { ...core.s };
    clip.at(touch.t, core);
    this.playing.mark = markOf(touch.kind, core.s, before);
    core.read();
    state.view = ctx.VIEWS.indexOf('from the Ring');   // the one view no other part moves the eye in; the eye is the shot's (pose)
    state.skipping = false;
    input.held.clear();
    if (fd.gates) fd.gates.material.visible = false;   // the way in is drawn for who flies it
    document.body.classList.add('replaying');
    return true;
  },

  stop() {
    const p = this.playing, ctx = this.ctx;
    if (!p) return;
    this.playing = null;
    if (p.read) ctx.core.read = p.read; else delete ctx.core.read;   // as it was: taken away whole, the film after it showed a craft that never moved
    ctx.core.read();
    Object.assign(ctx.state, p.was.state, { debt: 0 });
    Object.assign(ctx.input.hands, (this.settle = p.was.hands));
    Object.assign(ctx.input.look, p.was.look, { dragging: false });
    Object.assign(ret, p.was.home);
    ctx.input.held.clear();
    ctx.input.commands.length = 0;
    ctx.camera.fov = p.was.fov;
    ctx.camera.updateProjectionMatrix();
    if (fd.gates) fd.gates.material.visible = true;
    document.body.classList.remove('replaying');
  },

  // Each frame before the core would step: it takes none while a replay runs, and the replay moves on by the frame's time.
  slow(ctx) {
    const p = this.playing;
    if (!p) return Infinity;
    const shot = p.shots[p.i];
    p.t += Math.min(ctx.dt, 0.1) * shot.speed;
    if (p.t >= shot.to) {
      if (++p.i >= p.shots.length) { this.stop(); return ctx.state.warp; }
      p.t = p.shots[p.i].from;
    }
    const pace = p.shots[p.i].speed, words = `${pace === 1 ? '' : pace < 1 ? `slowed to ${pace.toFixed(1)}× · ` : `${pace.toFixed(1)}× · `}${p.t < p.touch ? '−' : '+'}${Math.abs(p.t - p.touch).toFixed(1)} s`;
    if (this.pace.textContent !== words) this.pace.textContent = words;
    return 0;
  },

  // The eye, while it plays: the shot's camera, in place of the page's.
  pose(ctx) {
    const p = this.playing;
    if (!p) return null;
    const c = camera(p.shots[p.i].cam, ctx.core.s, p.mark, p.t - p.touch);
    p.fov = ctx.camera.fov = c.fov;
    return { eye: c.eye, target: c.target, up: c.up };
  },
};
