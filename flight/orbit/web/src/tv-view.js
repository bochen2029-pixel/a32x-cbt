// tv-view.js — thrust vectoring on the page (orbit_tv.h). The key ` and the button switch it. While its law flies:
//   - the chase camera looks along the way the craft goes, not behind its nose, so that the nose is seen to swing and the
//     craft to slide on across it;
//   - an instrument at the foot of the screen shows the craft against the way it goes, by the attack, over the arc where
//     its wing flies and the arc where it does not; the bells as they stand and the drive's plume; the load and the speed,
//     with the last twelve seconds of it; and on the throttle's scale, the throttle that carries the weight;
//   - in the view, the nose's mark and the angle between it and the way the craft goes; and where that way is off the
//     screen, an arrow at its edge.
// tv-hud.js has the numbers and the words, without a browser. MIT.

import * as THREE from 'three';
import { AUTO } from './core.js';
import { add, scale, three } from './frames.js';
import { fixed, fmtDistance } from './hud.js';
import { Coach } from './tv-coach.js';
import { stall } from './hands-hud.js';
import { BURST_DEG, CATCH, GIMBAL_DEG, STILL, TV_OUT, Trail, groundIn, lookAlong, slideOf, tvLines, tvSays, tvState, tvStatus, wayInBody } from './tv-hud.js';
import { YawStrip } from './tv-yaw.js';

const D2R = Math.PI / 180;
const INK = 'rgba(236, 242, 248, 0.94)', DIM = 'rgba(176, 192, 208, 0.9)', FAINT = 'rgba(236, 242, 248, 0.28)', GLASS = 'rgba(5, 8, 13, 0.7)', EDGE = 'rgba(170, 200, 230, 0.26)';
const WAY = '#7cc7ff', LIFT = '#6fe08a', WARN = '#ffb35c', LOST = '#ff7d6e', FIRE = '#ffd9a0';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace', SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

// The craft in outline, metres in its own axes: from the side (forward, up) and from above (forward, right).
const SIDE = [[16, -0.3], [13.2, 0.5], [10.6, 1.5], [6, 1.9], [-4, 1.9], [-9.4, 1.6], [-13.4, 5.6], [-15.4, 5.6], [-15.9, 1.2], [-16.2, -0.6], [-12, -1.1], [9, -1.1]];
const TOP = [[16, 0], [13.5, 1.4], [9, 2.4], [-2.5, 4.8], [-12.4, 9], [-14.6, 9], [-15.4, 3], [-16.2, 2.4], [-16.2, -2.4], [-15.4, -3], [-14.6, -9], [-12.4, -9], [-2.5, -4.8], [9, -2.4], [13.5, -1.4]];

function path(g, points, k) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x * k, -y * k) : g.moveTo(x * k, -y * k)));
  g.closePath();
}

function arrow(g, x0, y0, x1, y1, head) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8); g.stroke();
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.42) * head, y1 - Math.sin(a - 0.42) * head); g.lineTo(x1 - Math.cos(a + 0.42) * head, y1 - Math.sin(a + 0.42) * head); g.closePath(); g.fill();
}

const words = (g, text, x, y, colour, font, align = 'left') => { g.font = font; g.textAlign = align; g.fillStyle = colour; g.fillText(text, x, y); };

// The dial, its middle at cx, cy and R to its ring: the way the craft goes to the right, the craft turned from it.
function drawDial(g, cx, cy, R, m) {
  g.save();
  g.translate(cx, cy);
  if (m.still) {   // standing: no way to be turned from, so the craft against the horizon, its nose up by the pitch
    g.strokeStyle = FAINT; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1;
    for (const a of [30, 60, 90, 120, 150]) { g.beginPath(); g.moveTo(Math.cos(a * D2R) * (R - 6), -Math.sin(a * D2R) * (R - 6)); g.lineTo(Math.cos(a * D2R) * R, -Math.sin(a * D2R) * R); g.stroke(); }
    g.strokeStyle = 'rgba(111, 224, 138, 0.75)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke();
  } else {
    // where the wing flies, where its vortices are bursting, and where it does not
    const arcs = [[0, BURST_DEG[0], LIFT], [BURST_DEG[0], BURST_DEG[1], WARN], [BURST_DEG[1], 180, LOST]];
    g.lineWidth = 3;
    for (const [a, b, colour] of arcs) for (const s of [1, -1]) {
      g.strokeStyle = colour;
      g.globalAlpha = m.attack >= a && m.attack < b + 1e-9 && s === Math.sign(m.angle || 1) ? 0.95 : 0.3;
      g.beginPath(); g.arc(0, 0, R, -s * a * D2R, -s * b * D2R, s > 0); g.stroke();
    }
    g.globalAlpha = 1;
    // the way it goes, and the angle to the nose
    g.strokeStyle = g.fillStyle = WAY;
    g.lineWidth = 2.5;
    arrow(g, 0, 0, R + 13, 0, 9);
    g.globalAlpha = 0.16;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.93, 0, -m.angle, m.angle > 0); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }
  // the craft, its bells and its plume
  g.rotate(-m.angle);
  const k = (R * 0.66) / 18.5, gimbal = m.view === 'side' ? m.gimbalPitch : -m.gimbalYaw;   // up on the dial: the plume goes the way the nose does
  for (const y of m.view === 'side' ? [0] : [1.5, -1.5]) {
    const a = gimbal * D2R + (m.view === 'side' ? -m.swivel * D2R * 0.4 : 0), x0 = -16.6 * k, y0 = -y * k, l = (2 + 9.5 * m.thrust) * k;
    const fire = g.createLinearGradient(x0, y0, x0 - Math.cos(a) * l, y0 - Math.sin(a) * l);
    fire.addColorStop(0, FIRE); fire.addColorStop(0.35, 'rgba(124, 199, 255, 0.75)'); fire.addColorStop(1, 'rgba(124, 199, 255, 0)');
    g.strokeStyle = fire; g.lineCap = 'round'; g.lineWidth = m.thrust > 0.01 ? 2.2 * k * 0.8 : 0.01;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - Math.cos(a) * l, y0 - Math.sin(a) * l); g.stroke();
    g.strokeStyle = INK; g.lineCap = 'butt'; g.lineWidth = 1.7 * k;
    g.beginPath(); g.moveTo(x0 + 0.6 * k, y0); g.lineTo(x0 - Math.cos(a) * 1.9 * k, y0 - Math.sin(a) * 1.9 * k); g.stroke();
  }
  if (m.view === 'side' && m.swivel > 2) {   // the lift nozzle, ahead
    const l = (1.5 + 9 * m.thrust * Math.sin(m.swivel * D2R)) * k;
    g.strokeStyle = 'rgba(124, 199, 255, 0.7)'; g.lineWidth = 1.6 * k;
    g.beginPath(); g.moveTo(8 * k, 1.1 * k); g.lineTo(8 * k, 1.1 * k + l); g.stroke();
  }
  path(g, m.view === 'side' ? SIDE : TOP, k);
  g.fillStyle = 'rgba(214, 224, 234, 0.92)'; g.fill();
  g.strokeStyle = 'rgba(4, 6, 10, 0.9)'; g.lineWidth = 1; g.stroke();
  g.restore();
}

// The instrument, its panel's top left corner at x, y. small: a phone's, the dial and two numbers.
function drawPanel(g, x, y, m, small) {
  const R = small ? 40 : 56, w = small ? 214 : 424, h = small ? 112 : 158;
  g.save();
  g.textBaseline = 'alphabetic';
  g.fillStyle = GLASS; g.strokeStyle = m.soon ? LOST : m.state === 'stands' ? 'rgba(124, 199, 255, 0.6)' : m.state === 'returns' ? 'rgba(255, 179, 92, 0.6)' : EDGE; g.lineWidth = 1;
  g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke();
  const cx = x + R + 30, cy = y + (small ? 60 : 88);
  if (m.free) { if (!m.soon) words(g, m.wing < 0.5 ? 'THE WING HAS LET GO' : 'ON THE WING AGAIN', x + 11, y + (small ? 18 : 21), m.wing < 0.5 ? WARN : LIFT, `700 ${small ? 11 : 13}px ${SANS}`); }
  else words(g, 'TV', x + 11, y + (small ? 19 : 21), WAY, `700 ${small ? 14 : 17}px ${MONO}`);
  const what = { stands: m.speed > STILL ? 'COMING TO A STAND' : 'STANDING ON THE THRUST', returns: 'BRINGING IT BACK' }[m.state] || (m.view === 'top' && m.attack > 20 ? 'FROM ABOVE' : '');
  if (m.soon) words(g, `GROUND IN ${m.soon} S`, x + (m.free ? 11 : small ? 36 : 40), y + (small ? 18 : 21), LOST, `700 ${small ? 11 : 13}px ${SANS}`);
  else if (what && !small && !m.free) words(g, what, x + 38, y + 20, m.state === 'returns' ? WARN : DIM, `600 10px ${SANS}`);
  drawDial(g, cx, cy, R, m);
  const colour = m.still || m.attack < BURST_DEG[0] ? INK : m.attack < BURST_DEG[1] ? WARN : LOST;
  const tx = cx + R + 28;
  words(g, `${fixed(m.still ? m.pitch : m.attack)}°`, tx, y + (small ? 44 : 50), colour, `600 ${small ? 24 : 30}px ${MONO}`);
  words(g, m.still ? 'NOSE UP' : 'ATTACK', tx, y + (small ? 57 : 64), DIM, `600 9px ${SANS}`);
  if (small) {
    words(g, m.still ? fmtDistance(m.height) : `${m.g.toFixed(1)} g`, tx, y + 79, INK, `600 14px ${MONO}`);
    words(g, `${m.speed.toFixed(0)} m/s`, tx, y + 98, INK, `600 14px ${MONO}`);
    g.restore();
    return;
  }
  words(g, m.still ? fmtDistance(m.height) : `${m.g.toFixed(1)} g`, tx + (m.still ? 70 : 90), y + 50, INK, `600 17px ${MONO}`);
  words(g, m.still ? 'HEIGHT, HELD' : 'LOAD', tx + (m.still ? 70 : 90), y + 64, m.still ? LIFT : DIM, `600 9px ${SANS}`);
  // the speed: now, how fast it is going, and the trace of it
  words(g, m.speed.toFixed(0), tx, y + 93, INK, `600 17px ${MONO}`);
  const wide = g.measureText(m.speed.toFixed(0)).width;
  words(g, 'm/s', tx + wide + 4, y + 93, DIM, `600 10px ${MONO}`);
  const falling = m.rate < -3, rising = m.rate > 3;
  words(g, falling || rising ? `${falling ? '▾' : '▴'} ${Math.abs(m.rate).toFixed(0)} a second` : 'steady', tx + wide + 30, y + 93, falling ? WARN : DIM, `600 10px ${SANS}`);
  const bx = tx, by = y + 102, bw = 138, bh = 40, top = Math.max(120, ...m.trail.map((p) => p[1]));
  g.strokeStyle = FAINT; g.lineWidth = 1;
  g.beginPath(); g.moveTo(bx, by + bh + 0.5); g.lineTo(bx + bw, by + bh + 0.5); g.stroke();
  if (m.trail.length > 1) {
    const t1 = m.trail[m.trail.length - 1][0], px = (t) => bx + bw - ((t1 - t) / m.span) * bw, py = (v) => by + bh - (v / top) * (bh - 3);
    g.beginPath();
    m.trail.forEach(([t, v], i) => (i ? g.lineTo(px(t), py(v)) : g.moveTo(px(t), py(v))));
    g.strokeStyle = WAY; g.lineWidth = 1.8; g.stroke();
    g.lineTo(bx + bw, by + bh); g.lineTo(px(m.trail[0][0]), by + bh); g.closePath();
    g.fillStyle = 'rgba(124, 199, 255, 0.13)'; g.fill();
  }
  // the bells on their gimbals: up turns the nose up, right turns it right
  const q = 46, gx = x + w - 96, gy = y + 34;
  g.strokeStyle = FAINT; g.lineWidth = 1;
  g.strokeRect(gx + 0.5, gy + 0.5, q, q);
  g.beginPath(); g.moveTo(gx + q / 2 + 0.5, gy + 4); g.lineTo(gx + q / 2 + 0.5, gy + q - 4); g.moveTo(gx + 4, gy + q / 2 + 0.5); g.lineTo(gx + q - 4, gy + q / 2 + 0.5); g.stroke();
  for (const side of [-1, 1]) {
    const dx = (m.gimbalYaw / GIMBAL_DEG) * (q / 2 - 4), dy = -((m.gimbalPitch + side * m.gimbalRoll) / GIMBAL_DEG) * (q / 2 - 4);
    g.fillStyle = side < 0 ? 'rgba(124, 199, 255, 0.95)' : 'rgba(255, 217, 160, 0.95)';
    g.beginPath(); g.arc(gx + q / 2 + dx + side * 2.6, gy + q / 2 + dy, 3.4, 0, Math.PI * 2); g.fill();
  }
  words(g, 'BELLS', gx + q / 2, gy + q + 13, DIM, `600 9px ${SANS}`, 'center');
  words(g, `±${GIMBAL_DEG}°`, gx + q / 2, gy + q + 25, FAINT, `600 9px ${SANS}`, 'center');
  // the throttle: the drive's thrust, the hand's lever, and the band where it carries the craft
  const px = x + w - 30, pt = y + 34, pb = y + h - 26, py = (v) => pb - (pb - pt) * Math.min(1, Math.max(0, v));
  g.fillStyle = 'rgba(124, 199, 255, 0.28)'; g.fillRect(px, py(m.thrust), 13, pb - py(m.thrust));
  g.strokeStyle = FAINT; g.strokeRect(px + 0.5, pt + 0.5, 12, pb - pt);
  if (m.hover < 1) {
    g.fillStyle = m.state === 'stands' ? 'rgba(111, 224, 138, 0.55)' : 'rgba(111, 224, 138, 0.26)';
    g.fillRect(px - 5, py(m.hover + CATCH), 4, py(m.hover - CATCH) - py(m.hover + CATCH));
    g.strokeStyle = LIFT; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px - 5, py(m.hover)); g.lineTo(px + 13, py(m.hover)); g.stroke();
  }
  g.strokeStyle = INK; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(px - 1, py(m.lever)); g.lineTo(px + 16, py(m.lever)); g.stroke();
  words(g, m.hover < 1 ? `STAND ${(m.hover * 100).toFixed(0)}` : 'THR', px + 15, y + h - 11, m.hover < 1 ? LIFT : DIM, `600 9px ${SANS}`, 'right');
  g.restore();
}

// A point at infinity along dir (site frame) as the camera sees it: on the screen, CSS pixels, with in true; or off it,
// with the way to it from the middle.
function sight(camera, dir, w, h) {
  const v = new THREE.Vector3(...three(scale(dir, 1e4))), ahead = v.clone().applyQuaternion(camera.quaternion.clone().invert());
  const toward = Math.atan2(-ahead.y, ahead.x);
  if (ahead.z > -1) return { in: false, toward };
  v.project(camera);
  const at = [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  return { in: Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98, at, toward };
}

// The nose and the way it goes, in the view: a mark for the nose, a line from the one to the other with the angle on it,
// and for whichever is off the screen, an arrow at its edge.
function drawInView(g, ctx, way, attack, w, h, clear) {
  const nose = sight(ctx.camera, ctx.axes.fwd, w, h), going = sight(ctx.camera, way, w, h);
  g.save();
  g.lineWidth = 2;
  if (nose.in) {
    const [x, y] = nose.at;
    for (const [colour, width] of [['rgba(0, 0, 0, 0.6)', 4.5], [INK, 2]]) {
      g.strokeStyle = colour; g.lineWidth = width;
      g.beginPath(); g.moveTo(x - 24, y); g.lineTo(x - 11, y); g.lineTo(x - 5.5, y + 8); g.lineTo(x, y); g.lineTo(x + 5.5, y + 8); g.lineTo(x + 11, y); g.lineTo(x + 24, y); g.stroke();
    }
  }
  if (nose.in && going.in && attack > 8) {
    const [x0, y0] = going.at, [x1, y1] = nose.at, l = Math.hypot(x1 - x0, y1 - y0);
    if (l > 60) {
      const ux = (x1 - x0) / l, uy = (y1 - y0) / l;
      g.setLineDash([5, 5]);
      g.strokeStyle = 'rgba(124, 199, 255, 0.7)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x0 + ux * 20, y0 + uy * 20); g.lineTo(x1 - ux * 28, y1 - uy * 28); g.stroke();
      g.setLineDash([]);
      words(g, `${fixed(attack)}°`, (x0 + x1) / 2 + 9, (y0 + y1) / 2 + 4, WAY, `600 13px ${MONO}`);
    }
  }
  if (!going.in) {   // the way it goes, off the screen: from the cockpit, nearly always, past the stall
    const c = Math.cos(going.toward), s = Math.sin(going.toward);   // to the edge of what the panels leave of the screen
    const k = Math.min(Math.abs(c) < 1e-6 ? 1e9 : (c > 0 ? clear.right - w / 2 : w / 2 - clear.left) / Math.abs(c), Math.abs(s) < 1e-6 ? 1e9 : (s > 0 ? clear.foot - h / 2 : h / 2 - clear.head) / Math.abs(s));
    if (k < 48) { g.restore(); return; }   // no room for it on a small screen: the dial says the same
    const x = w / 2 + c * k, y = h / 2 + s * k;
    g.strokeStyle = g.fillStyle = WAY; g.lineWidth = 2.5;
    arrow(g, x - c * 26, y - s * 26, x, y, 11);
    words(g, `the way it goes: ${fixed(attack)}°`, x - c * 40, y - s * 40 + 4, WAY, `600 11px ${SANS}`, c > 0.4 ? 'right' : c < -0.4 ? 'left' : 'center');
  }
  g.restore();
}

const flies = (state) => state === 'flies' || state === 'stands' || state === 'returns';

// The way the craft goes through the air, a unit vector in the axes its own are given in.
function wayOf(s, axes) {
  const b = wayInBody(s.alpha, s.beta);
  return add(add(scale(axes.fwd, b[0]), scale(axes.right, b[1])), scale(axes.down, b[2]));
}

export const tv = {
  name: 'tv',

  init(ctx) {
    ctx.core.addBlock('tv', '_oc_tv_out', '_oc_tv_out_len', TV_OUT);
    const hud = document.getElementById('hud'), buttons = document.getElementById('buttons');
    if (!hud) throw new Error('the page has no #hud for thrust vectoring');
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'tv-display';
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    hud.prepend(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.trail = new Trail();
    this.coach = new Coach();
    this.was = 'off';
    this.look = null;
    const thumbs = document.getElementById('touch');
    this.yaw = this.touch && thumbs ? new YawStrip(thumbs, ctx.input) : null;
    if (buttons) {
      const style = document.createElement('style');
      style.textContent = '#buttons button[data-cmd="tv"][aria-pressed="true"] { border-color: #7cc7ff; color: #7cc7ff; }';
      document.head.append(style);
      const b = document.createElement('button'), hold = document.getElementById('btn-sas');
      b.type = 'button';
      b.id = 'btn-tv';
      b.dataset.cmd = 'tv';
      b.textContent = 'TV';
      b.title = 'Thrust vectoring: the stick turns the craft on its drive (`)';
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', (e) => { ctx.command('tv'); e.stopPropagation(); });
      (hold ? hold.parentNode : buttons).insertBefore(b, hold ? hold.nextSibling : null);   // beside HOLD: both are how the stick answers
      this.button = b;
    }
  },

  command(c, ctx) {
    if (c !== 'tv') return false;
    if (Math.round(ctx.core.s.auto) === AUTO.show) { ctx.command('show'); return true; }   // in the middle of the display: the craft, with the mode already under it
    const m = ctx.core.m, t = ctx.core.tv;
    m._oc_tv(t.on > 0.5 ? 0 : 1);
    ctx.core.read();
    const auto = Math.round(ctx.core.s.auto), state = tvState(t);
    if (t.on < 0.5) ctx.say(state === 'returns' ? 'Thrust vectoring off: bringing the craft back to level flight first' : 'Thrust vectoring off');
    else if (auto !== AUTO.off) ctx.say(`Thrust vectoring on, for when the craft is yours: ${this.touch ? 'CREW' : 'Space'} takes it`);
    else if (state === 'waits' && t.why > 0.5) ctx.say(`Thrust vectoring on. ${tvStatus(t, ctx.core.s, this.touch).line.replace('HAND · TV WAITS: ', 'It waits: ')}`);
    else ctx.say('Thrust vectoring: the stick turns the craft');
    this.said = true;
    return true;
  },

  update(ctx) {
    const t = ctx.core.tv, s = ctx.s, state = s.crashed > 0 ? 'off' : tvState(t);
    if (state !== this.was) {
      const word = this.said || Math.round(s.auto) === AUTO.show ? '' : tvSays(this.was, state, t);   // the display has its own words
      if (word) ctx.say(word);
      this.was = state;
    }
    this.said = false;
    const flown = Math.round(s.auto) === AUTO.off ? this.coach.feed(s, t) : '';   // a word on what a person has just flown
    if (flown) ctx.say(flown);
    if (this.button) this.button.setAttribute('aria-pressed', String(t.on > 0.5));
    const past = stall(t, s);   // free hands past the wing's lift: the instrument comes up by itself, and stays for two seconds more
    this.past = past === 'gone' || (past && this.past > 0) ? 2 : Math.max(0, t.free > 0.5 ? (this.past || 0) - Math.min(0.1, ctx.dt || 0.016) : 0);
    const free = this.past > 0, flying = flies(state) || free;
    ctx.past = this.past;   // for the flight director, whose place it takes
    if (this.yaw) this.yaw.show((state === 'flies' || state === 'stands') && Math.round(s.auto) === AUTO.off);
    if (flying) this.trail.push(s.t, s.tas); else this.trail.clear();
    this.display(ctx, flying, free ? 'flies' : state, wayOf(s, ctx.axes), free);
  },

  // The chase camera's eye, turned about the craft from behind its nose, where main.js has it, to look along the way the craft
  // goes; dragging turns it from there as ever. It goes back behind the nose when the mode has let go. Placed here, before
  // anything is drawn from it, so that the ground and the shadows are too.
  pose(ctx, base, { axes, P, up }) {
    const s = ctx.core.s, state = s.crashed > 0 ? 'off' : tvState(ctx.core.tv), flying = flies(state);
    if (ctx.VIEWS[ctx.state.view] !== 'chase' || s.ringRange < 2e5 || s.crashed > 0 || !ctx.state.heading || (!flying && !this.look)) { this.look = null; return null; }
    this.look = lookAlong(this.look || ctx.state.heading, scale(wayOf(s, axes), s.tas), axes.fwd, up, flying, Math.min(0.1, ctx.dt || 0.016));
    const h = ctx.state.heading, k = this.look;
    if (!k || (!flying && k[0] * h[0] + k[1] * h[1] + k[2] * h[2] > 0.9999)) { this.look = null; return null; }
    const { az, el, dist } = ctx.input.look;
    const side = [k[1] * up[2] - k[2] * up[1], k[2] * up[0] - k[0] * up[2], k[0] * up[1] - k[1] * up[0]];
    const dir = add(scale(k, Math.cos(az)), scale(side, Math.sin(az)));
    return { eye: this.over(add(P, add(scale(dir, -Math.cos(el) * dist), scale(up, Math.sin(el) * dist))), up), target: base.target, up };
  },

  over(eye, up) {   // never under the ground
    const height = Math.hypot(eye[0], eye[1], eye[2] + 6371000) - 6371000;
    return height < 2 ? add(eye, scale(up, 2 - height)) : eye;
  },

  display(ctx, flying, state, way, free = false) {
    const g = this.g, w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const upright = flying && this.touch && w <= h;   // a phone held up: the box in the numbers' place, which say less; over the thumbs it stood on the craft
    if (this.upright !== upright) { this.upright = upright; document.body.classList.toggle('tv-box', upright); }
    if (!flying) {
      if (this.drawn) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.drawn = false; }
      return;
    }
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const t = ctx.core.tv, s = ctx.s, still = state === 'stands' && s.tas < STILL;   // too slow for an attack to mean anything
    const slide = still ? { view: 'side', attack: 0, angle: s.pitch * D2R } : slideOf(s.alpha, s.beta, this.slide || 'side');
    this.slide = slide.view;
    const m = {
      free, wing: t.wing, ...slide, state, still, soon: ctx.core.guard && ctx.core.guard.flying > 0.5 ? 0 : groundIn(s), attack: still ? 0 : t.attack, pitch: s.pitch, height: s.alt, g: s.g, speed: s.tas, rate: this.trail.rate(), trail: this.trail.at, span: this.trail.secs,
      thrust: s.throttle, lever: Math.round(s.auto) === AUTO.off ? ctx.input.hands.throttle : s.throttle, hover: s.alt < 60000 ? t.hover : 1, gimbalPitch: t.gimbalPitch, gimbalYaw: t.gimbalYaw, gimbalRoll: t.gimbalRoll, swivel: t.swivel,
    };
    const small = w < 700 || this.touch, pw = small ? 214 : 424, ph = small ? 112 : 158;
    const readouts = document.getElementById('readouts')?.getBoundingClientRect(), lever = this.touch && w > h ? document.getElementById('throttle')?.getBoundingClientRect() : null;
    let x = (w - pw) / 2, y = h - ph - 14;
    if (lever && lever.width) { x = lever.right - pw; y = lever.top - ph - 5; }   // a phone on its side: at the right, over the throttle
    else if (upright) { x = 12; y = (document.getElementById('top')?.getBoundingClientRect().bottom || 50) + 8; }
    else if (readouts && readouts.right + 14 > x) x = Math.min(w - pw - 14, readouts.right + 14);
    const shown = Math.round(s.auto) === AUTO.show;   // the display: its caption over the view, and seen from beside the runway neither the nose nor the way points anywhere
    if (s.tas > 5 && s.qbar > 20 && ctx.VIEWS[ctx.state.view] !== 'from the Ring' && !(shown && ctx.camera.fov < 49)) {
      drawInView(g, ctx, way, t.attack, w, h, { left: 40, right: w - (small ? 40 : 225), head: upright ? y + ph + 12 : small ? (readouts && readouts.right > w / 2 - 60 ? readouts.bottom + 12 : 90) : shown ? 176 : 78, foot: lever ? h - 140 : upright ? h - Math.max(190, this.yaw ? this.yaw.top() + 20 : 0) : y - 26 });
    }
    drawPanel(g, x, y, m, small);
    this.drawn = true;
  },

  hud(ctx) { return tvLines(ctx.core.tv, ctx.s, window.innerWidth < 560 || this.touch); },

  status(ctx) { return tvStatus(ctx.core.tv, ctx.s, this.touch); },
};
