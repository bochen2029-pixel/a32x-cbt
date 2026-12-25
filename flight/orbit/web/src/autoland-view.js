// autoland-view.js — the autoland on the page (orbit_autoland.h): AUTOLAND (Shift-C), which opens the Ring first where it
// may; the path standing in the sky; the eye behind the craft as it comes down the wheel, or beside the pad, or in the
// cockpit following the pad down; the instrument; what a person needs to fly the approach by hand, and how they flew it.
// The words are autoland-hud.js's, the geometry autoland-math.js's, the readings, the score and the panel's place
// autoland-score.js's; the path is drawn by autoland-path.js and the instrument by autoland-panel.js. MIT.

import * as THREE from 'three';
import { AUTO, RING } from './core.js';
import { landedLook } from './crew-shots.js';
import { AL_PH, AUTOLAND_OUT, aboutTheDeck, autolandCommand, autolandLines, autolandStatus, byHand, engagedText, onApproach, padText, phaseOf, refusedText, wavedText } from './autoland-hud.js';
import { FIX_OUT, approachEye, aside, behindYoke, cockpitLook, overPad, ringFrame, smooth, standEye, velocityOver, waysAt } from './autoland-math.js';
import { Film } from './autoland-film.js';
import { PANEL_CSS, Panel } from './autoland-panel.js';
import { SkyPath } from './autoland-path.js';
import { Flown, LENS, SIZE, lensFor, offCentre, placePanel } from './autoland-score.js';
import { DECK, DECK_V, padName } from './deck-hud.js';
import { deck } from './deck-view.js';
import { between } from './eye.js';
import { add, dot, length, scale, sub, unit } from './frames.js';
import { WORLD, airTable, ringAir, sigmaIn } from './ring-air.js';
import { sky } from './sky.js';

const GLIDE_S = 2.4;     // s of the watcher's time for the eye to go from one view's place to the approach's, and back
const AWAY_M = 50000;     // m: further from the Ring than the autoland begins (OC_DOCK_ENGAGE_M)
const SCORE_S = 40;      // s the score stays up, unless a command or a lift-off puts it away

// While the approach is on, the page's own marks for the Ring's hub and the orbit's velocity give way to the approach's, and
// the readouts draw in to their first line: the instrument has the numbers that matter, and the view is what is flown by.
const CSS = `
body.approach #fpm, body.approach #target { display: none !important; }
body.approach #readouts { height: 34px; line-height: 34px; padding-top: 0; padding-bottom: 0; max-width: 38ch; }
@media (pointer: coarse) { body.approach #readouts { display: none; } }
/* with a mouse, the buttons go from the view on the approach, all but a word where they are, and come back as it reaches them */
@media (hover: hover) and (pointer: fine) {
  #buttons > .group { transition: opacity 0.4s; }
  #buttons::before { content: "MENU"; position: absolute; right: 0; top: 0; padding: 9px 16px; border-radius: 6px; background: var(--glass); border: 1px solid var(--line); color: var(--ink); font: 600 11px/1 var(--sans);
    letter-spacing: 0.08em; opacity: 0; pointer-events: none; transition: opacity 0.4s; }
  body.approach #buttons:not(:hover):not(:focus-within) > .group { opacity: 0; }
  body.approach #buttons:not(:hover):not(:focus-within)::before { opacity: 1; }
}
@media (pointer: coarse) and (orientation: landscape) { body.approach #tour-caption { left: calc(24px + min(336px, 45vw)); right: 72px; width: auto; max-width: none; transform: none; } }
#al-pad i { position: absolute; left: -15px; top: -11px; width: 28px; height: 20px; border: solid #ff7ad9; border-width: 0 1.5px; border-radius: 3px; filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.9)); }
#al-pad span { position: absolute; left: 22px; top: -6px; font: 600 12px/1 var(--mono); letter-spacing: 0.06em; color: #ffd0f1; white-space: nowrap; text-shadow: var(--shadow); }
#al-pad { transition: opacity 0.4s; }
#al-way i, #al-fd i { position: absolute; left: -9px; top: -9px; width: 14px; height: 14px; border: 2px solid var(--vector); border-radius: 50%; box-shadow: 0 0 3px rgba(0, 0, 0, 0.8), inset 0 0 3px rgba(0, 0, 0, 0.6); }
#al-way i::before, #al-way i::after { content: ""; position: absolute; top: 6px; width: 12px; height: 2px; background: var(--vector); box-shadow: 0 0 3px rgba(0, 0, 0, 0.8); }
#al-way i::before { left: -14px; } #al-way i::after { right: -14px; }
#al-fd i { left: -17px; top: -17px; width: 30px; height: 30px; border-color: #ff7ad9; }
body.walking #al-pad, body.walking #al-way, body.walking #al-fd { display: none !important; }
#btn-autoland, #btn-world, #btn-deck { white-space: nowrap; padding-left: 4px !important; padding-right: 4px !important; }
${PANEL_CSS}`;

export const autoland = {
  name: 'autoland',

  init(ctx) {
    ctx.autoland = this;
    this.o = ctx.core.addBlock('autoland', '_oc_autoland_out', '_oc_autoland_out_len', AUTOLAND_OUT);
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.path = new SkyPath();
    ctx.ring.spin.add(this.path.group);
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    const hud = document.getElementById('hud');
    if (!hud) throw new Error('the page has no #hud for the autoland\'s instrument');
    this.panel = new Panel(hud);
    this.film = new Film(ctx, this.path, this.panel.el);
    this.marks = {};
    for (const [key, id, inside] of [['pad', 'al-pad', '<i></i><span></span>'], ['fd', 'al-fd', '<i></i>'], ['way', 'al-way', '<i></i>']]) {
      const m = document.createElement('div');
      m.id = id;
      m.className = 'mark';
      m.innerHTML = inside;
      hud.appendChild(m);
      this.marks[key] = m;
    }
    const land = document.getElementById('btn-deck'), world = document.getElementById('btn-world');
    if (land) {   // AUTOLAND before LAND DECK, and OPEN RING beside it
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-autoland';
      b.dataset.cmd = 'autoland';
      b.textContent = 'AUTOLAND';
      b.addEventListener('click', (e) => { ctx.input.commands.push('autoland'); e.stopPropagation(); });
      land.parentNode.insertBefore(b, land);
      if (world) land.parentNode.insertBefore(world, land);
    }
    this.air = airTable(ctx.core);   // the core's own air by height, for the instrument's picture of it
    this.flown = new Flown();
    this.score = null;
    this.seen = { phase: Math.round(this.o.phase), tdT: ctx.core.deck ? ctx.core.deck.tdT : 0, flying: false };
    this.share = 0;      // how far the eye has gone over to the approach's view
    this.shown = 0;      // and how far the path has come up
    this.placed = null;
    this.placedAt = -1e9;
    window.addEventListener('resize', () => { this.placedAt = -1e9; });
  },

  command(c, ctx) {
    // The film of an approach into the open Ring, by five cameras; any landing at all is shown again by the page's replay ([, replay-view.js).
    if (c === 'film') {
      if (!this.film.start(ctx)) ctx.say('Nothing to show again yet: it keeps the last landing by the approach into the open Ring');
      return true;
    }
    if (this.score && c !== 'view' && c !== 'help' && c !== 'sound' && c !== 'quality') this.score = null;   // looked at, and done with
    if (c === 'reset') { this.flown.fresh(); this.film.take(ctx, false, true); }
    const core = ctx.core, now = core.read();
    if (c === 'crew') {   // the controls handed over on the approach, and handed back: from the path to the path
      if (Math.round(now.auto) === AUTO.autoland && Math.round(this.o.phase) >= AL_PH.capture) { this.take(ctx); return true; }
      if (!byHand(now, this.o)) return false;
      return this.engage(ctx, 'The autoland has it, from here');
    }
    if (c !== 'autoland') return false;
    const s = now, act = autolandCommand(s, this.o, core.ringAir, core.dock, core.deck, this.touch);
    if (act.action === 'none') { ctx.say(act.say); return true; }
    if (act.action === 'pad') {
      if (typeof core.m._oc_autoland_pad !== 'function') { ctx.say('This core lands on the nearest pad'); return true; }
      const next = (Math.max(0, Math.round(this.o.pad)) + 1) % RING.deck.pads, got = core.m._oc_autoland_pad(next);
      core.read();
      ctx.say(padText(next, got));
      return true;
    }
    if (act.action === 'waveoff') {
      if (typeof core.m._oc_autoland_waveoff !== 'function' || core.m._oc_autoland_waveoff() !== 1) ctx.say('No wave-off from here: it is over the pad already');
      core.read();
      return true;
    }
    const opened = act.action === 'open' && ringAir.set(ctx, WORLD.open);
    core.auto(AUTO.autoland);
    if (Math.round(core.s.auto) !== AUTO.autoland) {   // refused: the Ring as it was, and why
      const why = refusedText(this.o.refused, { s: core.s, al: this.o, touch: this.touch });
      if (opened) ringAir.set(ctx, WORLD.roofed);
      ctx.say(why || 'The core did not take the autoland, and gave no reason');
      return true;
    }
    this.flown.fresh();
    this.path.fresh();
    ctx.say(engagedText(core.s, this.o, { opened, touch: this.touch }));
    return true;
  },

  // Handed back to the autoland by a person on the approach.
  engage(ctx, say) {
    const core = ctx.core;
    core.auto(AUTO.autoland);
    ctx.say(Math.round(core.s.auto) === AUTO.autoland ? say : refusedText(this.o.refused, { s: core.s, al: this.o, touch: this.touch }) || 'The core did not take the autoland, and gave no reason');
    return true;
  },

  // Taken by a person: the deck's hold, its speed the craft's own, and the throttle where it asks for the sink the craft has
  // now, so that nothing changes at the hand-over (deck.cpp, deckPilot: 8 m/s at the lever's stops, the middle's 12 % none).
  take(ctx) {
    const d = ctx.core.deck, up = Math.max(-8, Math.min(8, d.vertical)), lever = Math.abs(up) < 0.2 ? 0 : Math.sign(up) * (0.12 + (0.88 * Math.abs(up)) / 8);
    deck.toHold(ctx, this.touch ? 'Your controls: through the gates. The stick up is faster, let go it slows; THR sets the sink' : 'Your controls: through the gates. W is faster, let go it slows; = and − set the sink');
    ctx.input.hands.throttle = 0.5 + lever / 2;
  },

  // Whether the approach is what is looked at: being flown, or just landed by.
  watching(ctx) {
    const d = ctx.core.deck;
    return onApproach(ctx.s, this.o) || (Math.round(this.o.phase) === AL_PH.landed && !!d && d.onDeck > 0.5 && ctx.s.crashed === 0);
  },

  // While a replay plays the core stands still (main.js asks each frame).
  slow() { return this.film.on ? 0 : Infinity; },

  update(ctx) {
    if (this.film.on) { this.again(ctx); return; }
    const s = ctx.s, al = this.o, d = ctx.core.deck, dt = ctx.dt, phase = phaseOf(s, al), hand = byHand(s, al), flying = onApproach(s, al), watching = this.watching(ctx);
    if (phase !== this.seen.phase) {
      if (phase === AL_PH.waveoff) ctx.say(`Waved off: ${wavedText(al.waved) || 'off the approach'}. It stops over the air, and takes the pad from there`);
      this.seen.phase = phase;
    }
    this.judge(ctx, { flying, hand });
    document.body.classList.toggle('approach', watching);
    ctx.onApproach = watching || !!this.score;   // the deck's own display (deck-view.js) gives way while it is
    const { F, place, velocity, pad } = this.where;   // worked out as the eye was placed
    if (this.lens && Math.abs(ctx.camera.fov - this.lens) > 1e-3) { ctx.camera.fov = this.lens; ctx.camera.updateProjectionMatrix(); }   // sky.js puts the page's own back each frame before this
    // the path in the sky
    this.shown = step(this.shown, flying && phase !== AL_PH.waveoff ? 1 : 0, dt / 1.5);
    this.path.aim(pad);
    const over = phase >= AL_PH.hover && phase <= AL_PH.landed;
    this.path.update(ctx, { at: al.toGo, shown: this.shown, lines: 1 - (ctx.quiet || 0), near: over ? Math.max(0.4, 1 - smooth(DECK.gate, DECK.hover, al.height)) : 0 });
    this.mark(ctx, { F, place, velocity, pad, flying, hand: hand && !aboutTheDeck(s, al) });
    // the instrument; but not on a phone whose pilot flies about the deck: the eye is behind the craft then, and the box stood on it
    if ((flying || watching || this.score) && s.crashed === 0 && !(this.touch && aboutTheDeck(s, al))) {
      const w = waysAt(place), fwd = F.toRing(ctx.axes.fwd), right = scale(w.axis, -1), ahead = scale(w.spin, -1);
      this.panel.draw(this.placed.panel, s, al, ctx.core.ringAir, d, {
        dt, hand, score: this.score && !flying ? this.score : null, flown: this.flown.through, sigmaAt: (h) => sigmaIn(this.air, h),
        pitch: Math.asin(Math.max(-1, Math.min(1, dot(fwd, w.up)))), drift: { right: dot(velocity, right), ahead: dot(velocity, ahead) },
        cue: hand ? { right: -(al.fdAcross - d.across), up: al.fdVertical - d.vertical } : null,
        warp: ctx.state.warp !== 1 ? (ctx.state.warp === 0 ? 'PAUSED' : `TIME ${ctx.state.warp}×`) : '',
      });
    } else this.panel.hide();
    this.film.button.style.display = this.score && !flying && this.film.ready() ? 'block' : 'none';
  },

  // A frame of the replay: the path as it stood, by the film's lens.
  again(ctx) {
    ctx.onApproach = true;
    if (Math.abs(ctx.camera.fov - this.lens) > 1e-3) { ctx.camera.fov = this.lens; ctx.camera.updateProjectionMatrix(); }
    const phase = phaseOf(ctx.s, this.o), over = phase >= AL_PH.hover;
    this.path.update(ctx, { at: this.o.toGo, shown: ctx.core.deck.onDeck > 0.5 ? 0.35 : 1, near: over ? Math.max(0.4, 1 - smooth(DECK.gate, DECK.hover, this.o.height)) : 0 });
    this.film.tick(ctx, ctx.dt);
    if (!this.film.on) { this.path.fresh(); this.shown = 0; if (this.score) this.scoreAt = ctx.now; }   // over: the score is up again
  },

  // How the approach is flown, by place; and once down, its score.
  judge(ctx, { flying, hand }) {
    if (ctx.replay && ctx.replay.playing) return;   // seen again is not flown again
    const s = ctx.s, al = this.o, d = ctx.core.deck, phase = Math.round(al.phase);
    const fresh = flying && !this.seen.flying && al.toGo > 200;
    if (fresh) { this.flown.fresh(); this.path.fresh(); }
    this.seen.flying = flying;
    const coming = phase === AL_PH.capture && al.toGo > 0 && al.toGo < FIX_OUT + 400;   // to the fix, whose gate is the first
    this.film.take(ctx, flying && (hand || coming || phase >= AL_PH.final), fresh);
    if (flying && (hand || coming || phase === AL_PH.final || phase === AL_PH.convert)) {
      this.score = null;
      for (const g of this.flown.see(al, hand)) this.path.light(g.i, g.ok ? 1 : 2);
    }
    if (d.tdT !== this.seen.tdT) {
      if (d.tdT > 0 && Math.round(d.tdVerdict) !== DECK_V.crashed) { this.score = this.flown.result(d); this.scoreAt = ctx.now; }
      this.seen.tdT = d.tdT;
    }
    if (this.score && (ctx.now - this.scoreAt > SCORE_S * 1000 || d.onDeck < 0.5 && ctx.now - this.scoreAt > 3000 || s.crashed > 0)) this.score = null;
  },

  // Where the panel stands, clear of the page's other parts as they are now, and the lens that suits what is left.
  place() {
    const W = window.innerWidth, H = window.innerHeight, touch = this.touch;
    const rect = (id) => { const e = document.getElementById(id), r = e && e.getBoundingClientRect(); return r && r.width > 0 && r.height > 0 ? r : null; };
    const caption = document.getElementById('tour-caption'), words = caption && caption.classList.contains('shown') ? rect('tour-caption') : null;   // the tour's, over the view
    const top = rect('top'), list = rect('readouts'), stick = rect('stick'), throttle = rect('throttle'), buttons = rect('buttons');
    const foot = top ? top.bottom + 6 : 8, told = words ? words.bottom + 6 : 0, least = (...rs) => Math.min(H - 12, ...rs.filter(Boolean).map((r) => r.top));
    const beside = !touch && buttons && buttons.bottom > H - 12 - SIZE.h - 6 ? buttons.left : W;   // the buttons, where they come down as far as the panel
    const panel = !touch ? placePanel(W, H, { top: foot, told, left: list ? list.right : 0, right: beside })
      : W > H ? placePanel(W, H, { top: foot, told, low: least(stick), under: least(buttons), right: throttle ? throttle.left : W, touch })
        : placePanel(W, H, { top: foot, told, low: least(stick, throttle, buttons), touch });
    const lens = lensFor(H, panel.free);
    return { panel, W, H, lens, off: offCentre(W, H, panel.free, lens), share: { right: (2 * (panel.free.x + panel.free.w / 2) - W) / H, up: (H - 2 * (panel.free.y + panel.free.h / 2)) / H } };
  },

  // The lens and the aim that suit what is free, gone over to in about a second when that changes: a caption, a turned phone.
  settle(dt) {
    const to = this.placed, a = this.aim || (this.aim = { lens: to.lens, ...to.off }), k = 1 - Math.exp(-dt / 0.5);
    a.lens += (to.lens - a.lens) * k;
    for (const key of ['right', 'up', 'room']) a[key] += (to.off[key] - a[key]) * k;
    return a;
  },

  // The eye, by the view asked for (V): behind the craft, in the cockpit, or from the deck beside the pad. main.js asks for it
  // before it places the scene, so that the Ring's detail and the slices of its depth are worked out for this eye, and what
  // comes after draws from it. It goes over from the page's own, and back, in GLIDE_S.
  pose(ctx, base, { axes, P }) {
    const s = ctx.s, al = this.o, view = ctx.VIEWS[ctx.state.view], down = ctx.core.deck, landed = down && down.onDeck > 0.5 && Math.round(al.phase) === AL_PH.landed && s.t >= down.tdT;
    const look = landed ? landedLook(ctx.input.look, s.t - down.tdT, Boolean(ctx.opening) && ctx.opening.turned(ctx.input.look)) : ctx.input.look;   // and once down, closer (crew-shots.js)
    if (this.film.on) { const e = this.film.pose(ringFrame(s), P, axes, ctx.camera.aspect); this.lens = e.fov; return e; }
    const F = ringFrame(s), place = F.place(P), pad = al.pad >= 0 ? Math.round(al.pad) : 1, velocity = velocityOver(place, ctx.core.deck);
    this.where = { F, place, velocity, pad };
    if (ctx.now - this.placedAt > 700) { this.placed = this.place(); this.placedAt = ctx.now; }
    // gone over to, and back; but with the craft suddenly far from the Ring (a start somewhere else, chosen on the glide path)
    // there is no way back: the eye would come home through the Earth, two seconds of it
    // And a start on the path is a cut to its picture, not a swing round to it
    const to = this.watching(ctx) && !aboutTheDeck(s, al) ? 1 : 0;
    this.share = s.ringRange > AWAY_M ? 0 : ctx.state.cut ? to : step(this.share, to, ctx.dt / GLIDE_S);
    this.lens = 0;
    if (this.share === 0) this.aim = null;   // begun afresh next time
    if (this.share === 0 || sky.telescope || s.crashed > 0) return null;
    const share = smooth(0, 1, this.share), off = this.settle(ctx.dt), site = (e) => ({ eye: F.point(e.eye), target: F.point(e.target), up: F.fromRing(e.up) });
    const seen = (pose, lens) => { this.lens = lens; return { ...pose, fov: lens }; };
    if (view === 'chase') return seen(between(base, site(approachEye({ place, velocity, pad, toGo: al.toGo, aspect: ctx.camera.aspect, off, room: off.room }, look)), share), LENS.own + (off.lens - LENS.own) * share);
    if (view === 'from the Ring') { const e = standEye({ place, pad, off: this.placed.share }, look); return seen(site(e), e.fov); }
    if (view !== 'cockpit' || Math.abs(look.az) > 0.02) return null;   // the cockpit, looking where the pilot has not turned it
    const up = scale(axes.down, -1), way = aside(cockpitLook(axes.fwd, up, unit(sub(F.point(overPad(pad, 0, 0)), base.eye)), al.toGo), up, off);
    return between(base, { eye: base.eye, target: add(base.eye, scale(way, 100)), up }, share);
  },

  // The marks in the view: the pad, by name, until it is near; which way the craft is going over the wheel, in the cockpit and
  // for a person flying it; and for them the way the director would go. Fly the one onto the other, through the gates.
  mark(ctx, { F, place, velocity, pad, flying, hand }) {
    const al = this.o, phase = Math.round(al.phase), view = ctx.VIEWS[ctx.state.view], outside = view === 'from the Ring';
    const show = (key, p) => { const e = this.marks[key]; if (!p) { e.style.display = 'none'; return; } e.style.display = 'block'; e.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px)`; };
    const far = (v) => this.screen(ctx, scale(unit(F.fromRing(v)), 1e4), true);
    const near = flying && phase >= AL_PH.capture && phase <= AL_PH.convert || hand;
    show('pad', near && !outside && al.toGo > 260 ? this.screen(ctx, F.point(overPad(pad, 0, 0))) : null);
    this.marks.pad.style.opacity = behindYoke(F.place(ctx.cam), overPad(pad, 0, 0)) ? 0.25 : 1;   // on the bridge in the way it would stand like a sign of the bridge's
    if (this.named !== pad) { this.marks.pad.lastChild.textContent = padName(pad).toUpperCase(); this.named = pad; }
    const going = flying && !outside && (hand || view === 'cockpit') && phase !== AL_PH.waveoff && length(velocity) > 3;
    show('way', going ? far(velocity) : null);
    const w = waysAt(place), want = add(add(scale(w.spin, al.fdAlong), scale(w.axis, al.fdAcross)), scale(w.up, al.fdVertical));
    show('fd', hand && !outside && length(want) > 3 ? far(want) : null);
  },

  // A site-frame point, or a direction, on the screen: CSS pixels, or null behind the eye or off it.
  screen(ctx, p, direction = false) {
    const r = direction ? [p[0], p[2], -p[1]] : ctx.rel(p), v = new THREE.Vector3(...r), z = v.clone().applyQuaternion(ctx.camera.quaternion.clone().invert()).z;
    if (z > -1) return null;
    v.project(ctx.camera);
    return Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 ? null : [((v.x + 1) / 2) * window.innerWidth, ((1 - v.y) / 2) * window.innerHeight];
  },

  hud(ctx) { return autolandLines(ctx.s, this.o, window.innerWidth < 560); },

  status(ctx) { return ctx.core.deck ? autolandStatus(ctx.s, this.o, ctx.core.deck, this.touch) : null; },
};

// v toward to, by at most d.
function step(v, to, d) { return v < to ? Math.min(to, v + d) : Math.max(to, v - d); }
