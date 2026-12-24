// guard-view.js — the guard on the page (orbit_guard.h): the ground kept off a person's flight, on unless it is switched off
// with Shift-G, the button or ?guard=off, and remembered in this browser. Two features: the switch with its words, which comes
// early in features.js so that its status line stands before the flying modes'; and the sign over the view, which comes late,
// when every other part has placed the eye. guard-hud.js has the words and the shapes, without a browser. MIT.

import * as THREE from 'three';
import { add, scale, three, unit } from './frames.js';
import { GUARD_OUT, KEPT, SWITCHED, doingText, followClose, guardLines, guardSays, guardStatus, handsAt, runs, wanted } from './guard-hud.js';
import { fixed } from './hud.js';
import { wayInBody } from './tv-hud.js';

const COMING = '#ffb35c', HOLDS = '#6fe08a', LOST = '#ff7d6e', DARK = 'rgba(0, 0, 0, 0.55)';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

function kept() { try { return localStorage.getItem(KEPT); } catch { return null; } }
function keep(on) { try { localStorage.setItem(KEPT, on ? 'on' : 'off'); } catch { /* private browsing: kept for this visit only */ } }

export const guard = {
  name: 'guard',
  want: true,

  init(ctx) {
    this.g = ctx.core.addBlock('guard', '_oc_guard_out', '_oc_guard_out_len', GUARD_OUT);
    this.want = wanted(typeof location === 'undefined' ? '' : location.search, kept());
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.was = { flying: 0, prop: 1 };
    const buttons = document.getElementById('buttons'), beside = document.getElementById('btn-sas');
    if (buttons) {
      const style = document.createElement('style');
      style.textContent = '#buttons button[data-cmd="guard"][aria-pressed="true"] { border-color: #6fe08a; color: #6fe08a; }';
      document.head.append(style);
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'btn-guard';
      b.dataset.cmd = 'guard';
      b.textContent = 'GUARD';
      b.title = 'The guard: it will not let you fly into the ground (Shift-G)';
      b.setAttribute('aria-pressed', String(this.want));
      b.addEventListener('click', (e) => { ctx.command('guard'); e.stopPropagation(); });
      (beside ? beside.parentNode : buttons).insertBefore(b, beside ? beside.nextSibling : null);
      this.button = b;
    }
    this.ask(ctx);
  },

  // The core starts every flight with it off, so that a flight that never asks is what it always was. Asked here for each.
  ask(ctx) {
    if ((this.g.on > 0.5) === this.want) return;
    ctx.core.m._oc_guard(this.want ? 1 : 0);
    ctx.core.read();
  },
  slow(ctx) { this.ask(ctx); return Infinity; },   // before the core steps, each frame; it holds no time back

  command(c, ctx) {
    if (c !== 'guard') return false;
    this.want = !this.want;
    keep(this.want);
    this.ask(ctx);
    ctx.say(this.want ? SWITCHED.on : SWITCHED.off);
    return true;
  },

  update(ctx) {
    const s = ctx.s, word = guardSays(this.was, this.g, s);
    if (word) ctx.say(word);
    this.was = { flying: this.g.flying, prop: s.prop };
    if (this.button && this.button.getAttribute('aria-pressed') !== String(this.want)) this.button.setAttribute('aria-pressed', String(this.want));
  },

  hud(ctx) { return guardLines(this.g, ctx.s, window.innerWidth < 560); },

  status(ctx) { return guardStatus(this.g, ctx.s, this.touch, !!ctx.sea && ctx.sea.k.wave > 0); },
};

// Where a direction falls on the screen, CSS pixels, or null behind the eye or out of the picture's middle.
function onScreen(camera, dir, w, h) {
  const v = new THREE.Vector3(...three(scale(dir, 1e4)));
  if (v.clone().applyQuaternion(camera.quaternion.clone().invert()).z > -1) return null;
  v.project(camera);
  return Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.72 ? [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h] : null;
}

export const guardSign = {
  name: 'guard-sign',

  init() {
    const hud = document.getElementById('hud');
    if (!hud) throw new Error('the page has no #hud for the guard\'s sign');
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'guard-sign';
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    hud.prepend(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.shown = 0;       // how far the hands have closed, as drawn
    this.held = -1;       // s since the guard took the craft, on the page's clock, or -1
    this.gone = -1;       // and since it gave it back
    this.at = null;
    this.still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  },

  update(ctx) {
    const k = ctx.core.guard, s = ctx.s, dt = Math.min(0.1, ctx.dt || 0.016), flying = k.flying > 0.5;
    this.shown = followClose(this.shown, k.on > 0.5 && Math.round(k.silent) === 0 ? k.close : 0, dt);
    if (flying) { this.held = this.held < 0 ? 0 : this.held + dt; this.gone = -1; }
    else if (this.held >= 0) { this.held = -1; this.gone = 0; }
    else if (this.gone >= 0) this.gone = this.gone + dt > 2 ? -1 : this.gone + dt;
    const w = window.innerWidth, h = window.innerHeight;
    const camera = ctx.camera, away = three([k.wayE, k.wayN, k.wayU]);
    const v = new THREE.Vector3(...away).applyQuaternion(camera.quaternion.clone().invert());
    const flat = Math.hypot(v.x, v.y);
    if (flat > 0.15 || this.way === undefined) this.way = Math.atan2(-v.y, v.x);   // straight at the eye or away from it, the last
    const hands = handsAt(this.way, this.shown, this.held, this.gone);
    if (hands.seen < 0.02 || s.crashed > 0) {
      if (this.drawn) { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.drawn = false; }
      return;
    }
    // about the mark of the way the craft goes; where that is out of the picture, about the picture's middle
    const body = wayInBody(s.alpha, s.beta), going = add(add(scale(ctx.axes.fwd, body[0]), scale(ctx.axes.right, body[1])), scale(ctx.axes.down, body[2]));
    // near the Ring that is the way over its floor, or past it, as main.js has the mark, not the way through the Earth's air
    const past = s.ringRange < 2e5 && ctx.going && Math.hypot(...ctx.going) > 0.5 ? ctx.going : null;
    const mark = ((past || s.tas > 5) && onScreen(camera, past ? unit(past) : going, w, h)) || [w / 2, h * 0.46];
    const ease = this.at ? 1 - Math.exp(-dt / 0.07) : 1;
    this.at = this.at && Math.hypot(this.at[0] - mark[0], this.at[1] - mark[1]) < 0.5 * h ? [this.at[0] + (mark[0] - this.at[0]) * ease, this.at[1] + (mark[1] - this.at[1]) * ease] : mark;
    this.draw(ctx, hands, k, w, h);
  },

  draw(ctx, hands, k, w, h) {
    const g = this.g, dpr = Math.min(window.devicePixelRatio || 1, 2), small = w < 700 || h < 480;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const [x, y] = this.at, R = small ? 40 : 54, has = this.held >= 0 || this.gone >= 0, colour = k.hopeless > 0.5 ? LOST : has ? HOLDS : COMING;
    g.save();
    g.translate(x, y);
    g.lineCap = 'round';
    g.globalAlpha = hands.seen;
    for (const [ink, wide] of [[DARK, has ? 8 : 6.5], [colour, has ? 4 : 3]]) {
      g.strokeStyle = ink; g.lineWidth = wide;
      for (const [from, to] of hands.arcs) { g.beginPath(); g.arc(0, 0, R, from, to); g.stroke(); }
    }
    if (this.held >= 0) {   // the way it takes the craft: arrowheads that run up out of the hands
      const c = Math.cos(this.way), n = Math.sin(this.way);
      runs(3, this.held, this.still).forEach((seen, i) => {
        const out = R * (0.62 + 0.34 * i), wide = R * 0.26, back = R * 0.16;
        g.globalAlpha = hands.seen * seen;
        for (const [ink, thick] of [[DARK, 6.5], [colour, 3]]) {
          g.strokeStyle = ink; g.lineWidth = thick; g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(c * (out - back) - n * wide, n * (out - back) + c * wide);
          g.lineTo(c * out, n * out);
          g.lineTo(c * (out - back) + n * wide, n * (out - back) - c * wide);
          g.stroke();
        }
      });
    }
    g.restore();
    if (this.held >= 0) {
      const right = x + R + 26 + (small ? 118 : 170) < w, tx = right ? x + R + 22 : x - R - 22;
      g.save();
      g.textAlign = right ? 'left' : 'right';
      g.shadowColor = 'rgba(0, 0, 0, 0.9)'; g.shadowBlur = 6;
      g.fillStyle = colour;
      g.font = `700 ${small ? 14 : 17}px ${SANS}`;
      if ('letterSpacing' in g) g.letterSpacing = '0.16em';
      g.fillText('GUARD', tx, y - 3);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
      g.fillStyle = 'rgba(236, 242, 248, 0.94)';
      g.font = `500 ${small ? 11.5 : 13}px ${SANS}`;
      g.fillText(`${doingText(k.doing)}${k.load > 1.5 ? ` · ${fixed(k.load, 1)} g` : ''}`, tx, y + (small ? 13 : 16));
      g.restore();
    }
    this.drawn = true;
  },
};
