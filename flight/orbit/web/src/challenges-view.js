// challenges-view.js — the challenges on the page (challenges.js has the tasks and their judge): a panel with what is asked and
// how it goes, the slalom's rings in the sky and a mark on the next, and at the end a card with what it was worth, part by
// part, and the best so far. They are chosen from the start points' menu (scenes.js; CHALLENGES), and ?challenge=<name> in
// the address starts one. Starting again (Backspace, RESTART) is another go. The flight waits while the card is read. MIT.

import * as THREE from 'three';
import { CHALLENGES, GATES, GATE_R, Judge, challengeOf, fmtTime, keepBest, loadBests, medal } from './challenges.js';
import { AUTO } from './core.js';
import { fd } from './fd-view.js';
import { three } from './frames.js';
import { ret } from './return-view.js';
import { scenes } from './scenes.js';

const SETTLE = 1.6;   // s of flight between the end and the card, to see it happen
const CSS = `
  #task { position: absolute; top: calc(var(--edge-t) + 59px); left: var(--edge-l); display: none; box-sizing: border-box; width: min(430px, calc(100vw - 250px)); padding: 8px 11px 8px;
    background: var(--glass); border: 1px solid var(--line); border-radius: 6px; text-shadow: var(--shadow); }
  #task.shown { display: block; }
  #task b { display: flex; justify-content: space-between; gap: 22px; font: 600 13px/1.3 var(--mono); letter-spacing: 0.06em; color: var(--target); text-transform: uppercase; }
  #task b i { font-style: normal; color: var(--ink); font-variant-numeric: tabular-nums; }
  #task span { display: block; font-size: 12px; line-height: 1.4; color: var(--dim); margin: 1px 0 3px; }
  #task em { display: block; font: 12.5px/1.4 var(--mono); font-style: normal; font-variant-numeric: tabular-nums; min-height: 1.4em; }
  #task-mark { position: absolute; left: 0; top: 0; display: none; will-change: transform; }
  #task-mark i { position: absolute; left: -11px; top: -11px; width: 18px; height: 18px; border: 2px solid var(--target); border-radius: 50%; box-shadow: 0 0 3px rgba(0, 0, 0, 0.8); }
  #task-mark.off i { border-radius: 0; border-color: var(--target) var(--target) transparent transparent; transform: rotate(calc(var(--turn) + 45deg)); box-shadow: none; width: 14px; height: 14px; left: -8px; top: -8px; }
  #task-mark span { position: absolute; left: 15px; top: -7px; font: 600 11px/1 var(--mono); color: var(--target); white-space: nowrap; text-shadow: var(--shadow); }
  #task-mark.off span { left: 0; top: 14px; transform: translateX(-50%); }
  #score { position: fixed; inset: 0; z-index: 6; display: none; align-items: center; justify-content: center; pointer-events: auto; background: rgba(2, 4, 8, 0.4); }
  #score.shown { display: flex; }
  #score .card { box-sizing: border-box; width: min(430px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow-y: auto; padding: 20px 24px 20px; text-align: center; background: rgba(8, 12, 19, 0.94); border: 1px solid var(--line); border-radius: 11px;
    backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); }
  #score h2 { margin: 0; font: 600 13px/1.3 var(--mono); letter-spacing: 0.09em; text-transform: uppercase; color: var(--target); }
  #score .points { margin: 4px 0 0; font: 300 68px/1.05 var(--sans); letter-spacing: 0.01em; color: #fff; font-variant-numeric: tabular-nums; }
  #score .points small { font-size: 17px; font-weight: 400; color: var(--dim); letter-spacing: 0; margin-left: 8px; }
  #score .medal { min-height: 1.4em; margin: 0 0 12px; font: 600 13px/1.4 var(--sans); letter-spacing: 0.05em; }
  #score .gold { color: #ffd166; } #score .silver { color: #dfe7ef; } #score .bronze { color: #e3a06a; }
  #score .lost { margin: 12px 0 16px; font: 400 17px/1.45 var(--sans); color: #ffd9d3; }
  #score dl { margin: 0 0 16px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 5px 16px; text-align: left; font-size: 13px; line-height: 1.4; }
  #score dt { color: #cfd9e4; } #score dd { margin: 0; text-align: right; font: 13px/1.4 var(--mono); font-variant-numeric: tabular-nums; } #score dd small { color: var(--dim); font: inherit; font-size: 11px; }
  #score .ways { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
  #score .ways button { font: 600 12px/1.2 var(--sans); letter-spacing: 0.04em; color: var(--ink); background: rgba(190, 214, 240, 0.09); border: 1px solid rgba(170, 200, 230, 0.28); border-radius: 6px; padding: 10px 6px; min-height: 42px; cursor: pointer; }
  #score .ways button:first-child { background: rgba(124, 199, 255, 0.17); border-color: rgba(124, 199, 255, 0.65); }
  #score .ways button:hover { border-color: var(--vector); } #score .ways button:focus-visible { outline: 2px solid var(--vector); outline-offset: 1px; }
  #score .ways small { display: block; margin-top: 3px; font: 500 10.5px/1 var(--mono); letter-spacing: 0; color: var(--dim); }
  @media (pointer: coarse) { #task { right: var(--edge-r); width: auto; }
    body.tasked #readouts { display: none; } #score .ways small { display: none; } }
  @media (pointer: coarse) and (orientation: landscape) { #task span { display: none; } #score .points { font-size: 40px; } #score .card { padding: 12px 18px; } #score dl { margin-bottom: 9px; gap: 2px 14px; } #score .medal { margin-bottom: 5px; } }
`;
const NEXT = [2.4, 1.25, 0.32], AFTER = [0.75, 0.8, 0.9], DONE = [0.3, 1.5, 0.6], MISSED = [1.6, 0.3, 0.22];   // the rings, brighter than white where they should glow

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export const challenges = {
  name: 'challenges',
  task: null,      // the one being flown
  judge: null,
  shown: false,    // the card

  init(ctx) {
    this.ctx = ctx;
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.bests = loadBests(() => window.localStorage);
    scenes.bests = this.bests;
    document.head.append(el('style', { textContent: CSS }));
    const hud = document.getElementById('hud');
    this.panel = el('div', { id: 'task' }, el('b', {}, (this.title = el('u', { style: 'text-decoration: none' })), (this.clock = el('i'))), (this.goal = el('span')), (this.how = el('em')));
    this.mark = el('div', { id: 'task-mark' }, el('i'), (this.far = el('span')));
    this.card = el('div', { id: 'score' });
    this.card.setAttribute('role', 'dialog');
    this.card.setAttribute('aria-label', 'What it was worth');
    hud.append(this.mark, this.panel, this.card);
    window.addEventListener('keydown', (e) => { if (this.shown) this.key(e); }, true);
    this.rings = GATES.map((g) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(GATE_R, 2.4, 10, 72), new THREE.MeshBasicMaterial({ fog: false, transparent: true }));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...three(g.way)));
      m.visible = false;
      ctx.near.add(m);
      return m;
    });
    const asked = new URLSearchParams(location.search).get('challenge');
    if (asked !== null) {
      if (challengeOf(asked)) this.start(ctx, asked, { fresh: true });
      else ctx.say(`No challenge called ${asked}: there are ${CHALLENGES.map((c) => c.id).join(', ')}`);
    }
  },

  now(ctx) { const { s, dock, deck, ret, autoland: al } = ctx.core; return { s, dock, deck, ret, al }; },

  start(ctx, id, more) {
    const task = challengeOf(id);
    this.end();
    if (!task || !scenes.go(ctx, task.scene, more)) return;
    this.task = task;
    if (id === 'path' && ctx.autoland && ctx.autoland.take) ctx.autoland.take(ctx);   // its start point has the autoland flying: handed over as on any approach
    // The flight director has another way in mind: round to the field over Dallas, and on the glide one that wants a drive.
    this.quiet = id === 'glide' || id === 'slalom';
    // and the status line would offer the crew the way home at every moment; asked for, they still get it (command)
    this.home = ret.homeward;
    ret.homeward = false;
    this.judge = new Judge(task, this.now(ctx));
    this.title.textContent = task.name;
    this.goal.textContent = task.goal;
    this.panel.classList.add('shown');
    document.body.classList.add('tasked');
    const best = this.bests[id];
    if (id !== 'path') ctx.say(best === undefined ? `${task.name}: by hand${task.par ? ', and the clock is running' : ''}` : `${task.name}: ${best} to beat`);   // the handing over says its own
  },

  end() {
    this.task = this.judge = null;
    if (this.director) { fd.mode = this.director; this.director = ''; }   // as the pilot had it
    this.quiet = false;
    if (this.home) ret.homeward = true;
    this.home = false;
    this.closeCard();
    this.panel.classList.remove('shown');
    this.mark.style.display = 'none';
    document.body.classList.remove('tasked');
    for (const r of this.rings) r.visible = false;
  },

  command(c, ctx) {
    if (c.startsWith('task-')) {
      scenes.show(ctx, false);
      this.start(ctx, c.slice(5));
      return true;
    }
    if (!this.task || scenes.placing) return false;
    if (c === 'reset') { this.start(ctx, this.task.id); return true; }
    if (c === 'scenes' && this.shown) c = 'challenges';                       // from the card, the others
    if (c === 'challenges') { this.closeCard(); scenes.show(ctx, true, 'challenges'); return true; }
    if (c === 'crew' && this.home && Math.round(ctx.core.s.auto) === AUTO.off) {
      if (ctx.core.s.prop > 0) {
        ret.homeward = true;
        ctx.core.auto(AUTO.return);
        ctx.say('The crew has it: home to KDFW 17C from here');
      } else ctx.say('Nothing in the tank: the crew has no drive to fly it with. It is yours to land');
      return true;
    }
    if (c === 'tour' || c.startsWith('scene-')) this.end();
    else if (this.shown && c !== 'help' && c !== 'quality') this.end();       // flown on: the card has been read
    return false;
  },

  update(ctx) {
    if (!this.task) return;
    if (this.quiet && fd.mode && fd.mode !== 'off') { this.director = fd.mode; fd.mode = 'off'; }
    this.quiet = false;
    const now = this.now(ctx), s = now.s, was = this.judge.over, over = this.judge.watch(now), run = this.judge.run;
    if (over && !was) {
      this.doneAt = s.t;
      const best = over.parts ? this.bests[this.task.id] : undefined;
      this.result = { ...over, was: best, best: !!over.parts && keepBest(this.bests, this.task.id, over.points, () => window.localStorage) };
      if (over.parts) this.cue(ctx);
    }
    if (over && !this.shown && (s.t >= this.doneAt + SETTLE || s.crashed > 0)) this.showCard(ctx);
    if (run.said) { ctx.say(run.said); run.said = ''; this.cue(ctx); }
    // the panel
    const from = this.task.id === 'slalom' ? run.from : run.t0;
    // the clock where it counts; where it does not, the best so far
    const best = this.bests[this.task.id], clock = over ? '' : !this.task.par ? (best === undefined ? '' : `best ${best}`) : from === null ? '0:00.0' : fmtTime(s.t - from), how = this.judge.line(now);
    if (this.clock.textContent !== clock) this.clock.textContent = clock;
    if (this.how.textContent !== how) this.how.textContent = how;
    if (ctx.now > (this.laidAt || 0) + 250) {   // under the status line, however many lines it takes
      this.laidAt = ctx.now;
      const top = `${Math.round(document.getElementById('top').getBoundingClientRect().bottom + 8)}px`;
      if (this.panel.style.top !== top) this.panel.style.top = top;
    }
    this.sky(ctx, over ? null : run);
  },

  cue(ctx) { if (ctx.sound && ctx.sound.cue) ctx.sound.cue('chime'); },

  // The slalom's rings: the next one lit, the one after it plain, those behind green or red; and the mark on the next, at the
  // edge of the screen with an arrow while it is out of sight.
  sky(ctx, run) {
    const on = this.task.id === 'slalom';
    this.rings.forEach((m, i) => {
      const next = run ? run.next : GATES.length;
      m.visible = on && i <= next + 2;
      if (!m.visible) return;
      m.position.set(...ctx.rel(GATES[i].at));
      const beat = 0.8 + 0.2 * Math.sin(ctx.now / 160), passed = this.judge.run.passed[i];
      const c = i < next ? (passed ? DONE : MISSED) : i === next ? NEXT.map((x) => x * beat) : AFTER;
      m.material.color.setRGB(...c);
      m.material.opacity = i <= next ? 1 : 0.55;
    });
    const g = on && run && GATES[run.next];
    if (!g) { this.mark.style.display = 'none'; return; }
    const w = window.innerWidth, h = window.innerHeight, v = new THREE.Vector3(...ctx.rel(g.at)), d = v.length();
    v.applyQuaternion(ctx.camera.quaternion.clone().invert());
    const k = h / 2 / Math.tan((ctx.camera.fov * Math.PI) / 360), z = Math.max(1, Math.abs(v.z));
    let x = (v.x * k) / z, y = (-v.y * k) / z;
    const far = Math.max(Math.abs(x) / (w / 2 - 60), Math.abs(y) / (h / 2 - 70)), off = v.z > -1 || far > 1;
    if (off) { const f = Math.max(far, 1e-6); x /= f; y /= f; }
    this.mark.style.display = 'block';
    this.mark.classList.toggle('off', off);
    if (off) this.mark.style.setProperty('--turn', `${(Math.atan2(y, x) * 180) / Math.PI}deg`);
    this.mark.style.transform = `translate(${(w / 2 + x).toFixed(1)}px, ${(h / 2 + y).toFixed(1)}px)`;
    const words = d < 1000 ? `${d.toFixed(0)} m` : `${(d / 1000).toFixed(1)} km`;
    if (this.far.textContent !== words) this.far.textContent = words;
  },

  // ---- the card ----------------------------------------------------------------------------------------------------

  showCard(ctx) {
    const r = this.result, lost = !r.parts, m = lost ? '' : medal(r.points), way = (cmd, words, key) => {
      const b = el('button', { type: 'button' }, words, el('small', { textContent: key }));
      b.addEventListener('click', (e) => { e.stopPropagation(); ctx.input.commands.push(cmd); });
      return b;
    };
    this.shown = true;
    this.warp = ctx.state.warp;
    ctx.state.warp = 0;   // the flight waits
    ctx.input.held.clear();
    const said = lost ? '' : r.best ? (r.was === undefined ? 'Your first: the one to beat' : `A new best, from ${r.was}`) : `Your best is ${r.was}`;
    const card = el('div', { className: 'card' }, el('h2', { textContent: this.task.name }));
    if (lost) card.append(el('p', { className: 'lost', textContent: r.lost }));
    else {
      card.append(el('p', { className: 'points' }, String(r.points), el('small', { textContent: 'of 1000' })),
        el('p', { className: `medal ${m}`, textContent: [m && m[0].toUpperCase() + m.slice(1), said].filter(Boolean).join(' · ') }),
        el('dl', {}, ...r.parts.flatMap(([words, n, most]) => [el('dt', { textContent: words }), el('dd', {}, String(n), el('small', { textContent: most ? ` /${most}` : '' }))])));
    }
    const watch = ctx.replay && ctx.replay.touch && ctx.replay.touch.t > this.judge.run.t0 ? [way('replay', 'WATCH IT', '[')] : [];   // the landing from outside; then the card again
    card.append(el('div', { className: 'ways' }, way('reset', 'AGAIN', 'Backspace'), ...watch, way('challenges', 'OTHERS', '\\'), way('task-on', 'FLY ON', 'Esc')));
    this.card.replaceChildren(card);
    this.card.classList.add('shown');
    if (!this.touch) card.querySelector('.ways button').focus({ preventScroll: true });
  },

  closeCard() {
    if (!this.shown) return;
    this.shown = false;
    this.card.classList.remove('shown');
    if (this.card.contains(document.activeElement)) document.activeElement.blur();
    const { state } = this.ctx;
    if (state.warp === 0) { state.warp = 1; state.debt = 0; }
  },

  // While the card is up its keys are its own: the arrows go from button to button, Esc flies on.
  key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ways = [...this.card.querySelectorAll('.ways button')], at = ways.indexOf(document.activeElement);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Tab: e.shiftKey ? -1 : 1 }[e.key];
    if (step) { e.preventDefault(); e.stopImmediatePropagation(); ways[(at + step + ways.length) % ways.length].focus(); }
    else if (e.key === 'Escape') { e.stopImmediatePropagation(); this.ctx.input.commands.push('task-on'); }
  },
};
