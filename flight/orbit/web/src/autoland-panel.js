// autoland-panel.js — the autoland's instrument: one panel of the page's glass, with three things side by side. The gate:
// the path as it is seen from behind the craft, the next gate and the craft's own outline at one scale, so that to keep the
// one inside the other is to be on the path. The wheel: the Ring from its side, to scale, the floor curving up behind the
// craft, the path down it, the air over it, and the weight that grows as the craft slows, drawn as an arrow. And the numbers
// that change on the way down: the speed against its schedule, the pull, the air. Over them the phase, the way to go and
// the time; under them the sink, the height and the propellant. Once down it shows how it was flown. What it reads and
// where it stands are autoland-score.js's. MIT.

import { AL_PH, DOT, STEPS, phaseLabel } from './autoland-hud.js';
import { DECIDE_OUT, FIX_OUT, GATE, arcOf, gateList, pathHeight, wheelView } from './autoland-math.js';
import { goText, readings, through } from './autoland-score.js';
import { DECK } from './deck-hud.js';
import { AIR_TOP_M } from './ring-air.js';

const INK = '#eef3f8', DIM = '#bccad8', LINE = 'rgba(170, 200, 230, 0.16)';
// Each colour means one thing here: pink the path and what the guidance wants, blue what is measured, violet the weight, green
// well, and amber only what is not.
const CYAN = '#7cc7ff', PATH = '#ff7ad9', GREEN = '#6fe08a', AMBER = '#ffb35c', WEIGHT = '#bfa8ff', AIR = [150, 210, 255];
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace', SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const GATES = gateList();

export const PANEL_CSS = `
#autoland-panel { position: absolute; display: none; pointer-events: none; border-radius: 9px; border: 1px solid var(--line, rgba(170, 200, 230, 0.26));
  background: linear-gradient(180deg, rgba(10, 16, 25, 0.78), rgba(5, 8, 13, 0.86)); backdrop-filter: blur(7px); -webkit-backdrop-filter: blur(7px);
  box-shadow: 0 6px 26px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(200, 225, 255, 0.07); box-sizing: border-box; }
#autoland-panel canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
body.walking #autoland-panel { display: none !important; }
`;

// ---- strokes and words -----------------------------------------------------------------------------------------------
function text(g, str, x, y, { size = 12, colour = INK, align = 'left', weight = 600, font = MONO, space = 0 } = {}) {
  g.font = `${weight} ${size}px ${font}`;
  if ('letterSpacing' in g) g.letterSpacing = `${space}px`;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = colour;
  g.fillText(str, x, y);
  const w = g.measureText(str).width;
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}
const label = (g, str, x, y, o = {}) => text(g, str, x, y, { size: 10, colour: DIM, font: SANS, space: 0.7, ...o });
function poly(g, pts, close = false) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}
function box(g, x, y, w, h, r = 4) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }

// ---- the gate ----------------------------------------------------------------------------------------------------------
// The craft from behind, in metres: x right, y up. Its wings span 18 m, two short of the gate.
const TAIL = [[-9, -0.55], [-2.6, 0.35], [-1.8, 1.6], [0, 2.1], [1.8, 1.6], [2.6, 0.35], [9, -0.55], [2.6, -1.25], [-2.6, -1.25]];
const FINS = [[[-2.9, 0.3], [-4.0, 5.0], [-3.5, 5.0], [-2.1, 1.0]], [[2.9, 0.3], [4.0, 5.0], [3.5, 5.0], [2.1, 1.0]]];

// cue: a person's: the velocity the director wants less the craft's own, m/s to the right and up; null while the crew flies.
function drawGate(g, r, R, cue) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = r.w / (4 * DOT.loc), d = { x: r.w / 4, y: r.h / 4 };   // px a metre, and a dot
  g.save();
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(124, 199, 255, 0.05)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
  g.clip();
  g.strokeStyle = LINE;
  poly(g, [[r.x, cy], [r.x + r.w, cy]]); g.stroke();
  poly(g, [[cx, r.y], [cx, r.y + r.h]]); g.stroke();
  g.strokeStyle = 'rgba(200, 220, 240, 0.3)'; g.lineWidth = 1;
  for (const j of [-1, 1]) { poly(g, [[cx + j * d.x, cy - 3], [cx + j * d.x, cy + 3]]); g.stroke(); poly(g, [[cx - 3, cy + j * d.y], [cx + 3, cy + j * d.y]]); g.stroke(); }
  // the gate, where the path is from the craft; held at the edge when it is further than that; before the path is met, only its
  // shape, faint, to come
  if (!R.meets) { g.strokeStyle = 'rgba(255, 122, 217, 0.32)'; g.lineWidth = 1.5; g.setLineDash([4, 4]); g.strokeRect(cx - d.x, cy - d.y, 2 * d.x, 2 * d.y); g.setLineDash([]); }
  const lim = 1.55, gx = cx + Math.max(-lim, Math.min(lim, R.gate.x)) * d.x, gy = cy - Math.max(-lim, Math.min(lim, R.gate.y)) * d.y;
  const out = Math.abs(R.gate.x) > lim || Math.abs(R.gate.y) > lim, colour = R.gate.ok ? PATH : AMBER;
  if (R.meets) {
    g.strokeStyle = colour; g.lineWidth = 2;
    g.shadowColor = colour; g.shadowBlur = 5;
    if (out) g.setLineDash([4, 3]);
    g.strokeRect(gx - d.x, gy - d.y, 2 * d.x, 2 * d.y);
    g.setLineDash([]);
    g.shadowBlur = 0;
    g.fillStyle = R.gate.ok ? 'rgba(255, 122, 217, 0.07)' : 'rgba(255, 179, 92, 0.07)';
    g.fillRect(gx - d.x, gy - d.y, 2 * d.x, 2 * d.y);
  }
  // the craft
  const at = ([x, y]) => [cx + x * k, cy - (y - 0.4) * k];
  g.fillStyle = 'rgba(238, 243, 248, 0.88)';
  poly(g, TAIL.map(at), true); g.fill();
  for (const f of FINS) { poly(g, f.map(at), true); g.fill(); }
  g.fillStyle = '#0a1019';
  for (const x of [-0.95, 0.95]) { g.beginPath(); g.arc(...at([x, 0.1]), 0.72 * k, 0, 7); g.fill(); }
  if (cue) {   // the way to push: a ring at the end of a line from the craft
    const m = Math.hypot(cue.right, cue.up), f = m > 0.05 ? (Math.min(1, m / 6) * r.h * 0.42) / m : 0, x = cx + cue.right * f, y = cy - cue.up * f;
    g.strokeStyle = PATH; g.lineWidth = 1.6;
    poly(g, [[cx, cy], [x, y]]); g.stroke();
    g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = 'rgba(8, 12, 18, 0.8)'; g.fill(); g.stroke();
  }
  g.restore();
}

// Over the pad: the pad from above, the nose up the picture, the craft's middle the cross, the touchdown's circle the target.
function drawPlan(g, r, s, c, drift) {
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = r.h / 24;   // 24 m of deck top to bottom
  g.save();
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(124, 199, 255, 0.05)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
  g.clip();
  // the nose is against the spin and the right wing toward -axis: the pad's centre is c to the right and s ahead
  const px = cx + c * k, py = cy - s * k, on = Math.hypot(s, c) <= DECK.tolOff;
  g.strokeStyle = 'rgba(238, 243, 248, 0.4)'; g.lineWidth = 1.2;
  poly(g, [[px - 60, py], [px + 60, py]]); g.stroke();
  poly(g, [[px, py - 60], [px, py + 60]]); g.stroke();
  g.beginPath(); g.arc(px, py, 25 * k, 0, 7); g.stroke();
  g.strokeStyle = on ? GREEN : AMBER; g.lineWidth = 2;
  g.beginPath(); g.arc(px, py, DECK.tolOff * k, 0, 7); g.stroke();
  g.strokeStyle = INK; g.lineWidth = 2;
  poly(g, [[cx - 7, cy], [cx + 7, cy]]); g.stroke();
  poly(g, [[cx, cy - 7], [cx, cy + 7]]); g.stroke();
  if (Math.hypot(drift.right, drift.ahead) > 0.05) { g.strokeStyle = CYAN; g.lineWidth = 2; poly(g, [[cx, cy], [cx + drift.right * 14, cy - drift.ahead * 14]]); g.stroke(); }
  g.restore();
}

// ---- the wheel -----------------------------------------------------------------------------------------------------------
// air: sigma by height (ring-air.js's table); flown: how each gate was flown (0 ahead, 1 through, 2 outside); pitch: the
// nose's angle up from level with the floor, rad.
function drawWheel(g, r, al, R, { sigmaAt, flown, pitch }) {
  const v = wheelView(R.left, al.height, r.w, r.h, { edge: r.h > 70 ? 13 : 9 }), at = (s, h) => { const p = v.at(s, h); return [r.x + p[0], r.y + p[1]]; };
  const line = (a, b, h, n) => arcOf(v, a, b, h, n).map(([x, y]) => [r.x + x, r.y + y]);
  g.save();
  box(g, r.x, r.y, r.w, r.h, 5);
  g.fillStyle = 'rgba(2, 4, 8, 0.45)'; g.fill();
  g.strokeStyle = LINE; g.lineWidth = 1; g.stroke();
  g.clip();
  const from = v.from, to = v.to, floor = line(from, to, 0);
  // what is outside the wheel, below its floor; the whole wheel is a ring of it
  const earth = g.createLinearGradient(0, r.y + r.h * 0.2, 0, r.y + r.h);
  earth.addColorStop(0, 'rgba(86, 104, 124, 0.30)'); earth.addColorStop(1, 'rgba(40, 52, 66, 0.55)');
  g.fillStyle = v.whole ? 'rgba(120, 142, 166, 0.55)' : earth;
  poly(g, [...floor, ...line(from, to, v.whole ? -5 / v.k : -90 / v.k).reverse()], true); g.fill();
  // the air, as dense as it is
  const N = v.k * AIR_TOP_M < 6 ? 2 : 12;
  for (let i = 0; i < N; i++) {
    const h0 = (AIR_TOP_M * i) / N, h1 = (AIR_TOP_M * (i + 1)) / N, a = sigmaAt((h0 + h1) / 2);
    poly(g, [...line(from, to, h0), ...line(from, to, h1).reverse()], true);
    g.fillStyle = `rgba(${AIR.join(', ')}, ${(0.36 * a).toFixed(3)})`; g.fill();
  }
  g.strokeStyle = 'rgba(214, 228, 242, 0.75)'; g.lineWidth = 1.4;
  poly(g, floor); g.stroke();
  // the pad
  g.strokeStyle = GREEN; g.lineWidth = Math.max(2.5, 2.2 * v.k);
  poly(g, line(-Math.max(25, 5 / v.k), Math.max(25, 5 / v.k), 0, 6)); g.stroke();
  // the path: what is flown of it dim
  const s = Math.max(0, Math.min(al.toGo, FIX_OUT));
  g.strokeStyle = 'rgba(255, 122, 217, 0.30)'; g.lineWidth = 1.2;
  if (s < FIX_OUT - 5) { poly(g, line(s, FIX_OUT, null)); g.stroke(); }
  g.strokeStyle = PATH; g.lineWidth = 1.6;
  if (s > 2) { poly(g, line(0, s, null)); g.stroke(); }
  GATES.forEach((q, i) => {
    const [x, y] = at(q.s, q.h), [x1, y1] = at(q.s, q.h + 10), n = Math.hypot(x1 - x, y1 - y) || 1, half = Math.max(q.kind === 'gate' ? 3 : 5, (GATE.h / 2) * v.k);
    g.strokeStyle = flown[i] === 1 ? 'rgba(111, 224, 138, 0.9)' : flown[i] === 2 ? AMBER : q.kind === 'gate' ? 'rgba(255, 122, 217, 0.75)' : INK;
    g.lineWidth = q.kind === 'gate' ? 1 : 1.4;
    poly(g, [[x - ((x1 - x) / n) * half, y - ((y1 - y) / n) * half], [x + ((x1 - x) / n) * half, y + ((y1 - y) / n) * half]]); g.stroke();
  });
  // the craft, where it is and as it is pitched, and its weight
  const [cx, cy] = at(al.toGo, al.height), [ux, uy] = at(al.toGo, al.height + 10), un = Math.hypot(ux - cx, uy - cy) || 1, up = [(ux - cx) / un, (uy - cy) / un], fore = [-up[1], up[0]];
  const len = R.pull.value * 30;
  if (len > 2) {
    const tip = [cx - up[0] * (len + 5), cy - up[1] * (len + 5)];
    g.strokeStyle = WEIGHT; g.fillStyle = WEIGHT; g.lineWidth = 2;
    poly(g, [[cx, cy], [cx - up[0] * len, cy - up[1] * len]]); g.stroke();
    poly(g, [tip, [cx - up[0] * (len - 2) + fore[0] * 3.6, cy - up[1] * (len - 2) + fore[1] * 3.6], [cx - up[0] * (len - 2) - fore[0] * 3.6, cy - up[1] * (len - 2) - fore[1] * 3.6]], true); g.fill();
  }
  const size = Math.max(9, 18 * v.k), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const craft = (a, b) => { const f = a * cp - b * sp, q = a * sp + b * cp; return [cx + (fore[0] * f + up[0] * q) * size, cy + (fore[1] * f + up[1] * q) * size]; };
  g.fillStyle = INK; g.strokeStyle = 'rgba(4, 8, 14, 0.9)'; g.lineWidth = 1.2;
  poly(g, [craft(1, 0.02), craft(0.35, 0.15), craft(-0.45, 0.16), craft(-0.85, 0.42), craft(-0.98, 0.42), craft(-0.9, 0.0), craft(-0.9, -0.1), craft(0.5, -0.11)], true);
  g.fill(); g.stroke();
  // once there is room for the word, where the air begins, and the point where it is decided; and the scale, which changes on
  // the way in: a length of floor in round metres
  if (AIR_TOP_M * v.k > 15) {
    g.strokeStyle = 'rgba(150, 210, 255, 0.55)'; g.lineWidth = 1; g.setLineDash([3, 3]);
    poly(g, line(from, to, AIR_TOP_M)); g.stroke(); g.setLineDash([]);
    const y = at(from * 0.6, AIR_TOP_M)[1];
    if (y > r.y + 4) label(g, 'AIR', r.x + r.w - 7, y + 12, { colour: 'rgba(170, 220, 255, 0.95)', size: 9.5, align: 'right' });
  }
  if (s > DECIDE_OUT + 60 && s < 2600) { const [x, y] = at(DECIDE_OUT, pathHeight(DECIDE_OUT)); label(g, 'DECIDE', x + 5, y - 9, { size: 8.5, colour: 'rgba(214, 226, 238, 0.8)' }); }
  if (!v.whole) {
    const m = [10, 20, 50, 100, 200, 500, 1000, 2000].filter((q) => q * v.k < r.w * 0.24).pop() || 10, x1 = r.x + r.w - 8, x0 = x1 - m * v.k, y = r.y + 8;
    g.strokeStyle = 'rgba(214, 226, 238, 0.7)'; g.lineWidth = 1;
    poly(g, [[x0, y - 3], [x0, y], [x1, y], [x1, y - 3]]); g.stroke();
    label(g, m < 1000 ? `${m} m` : `${m / 1000} km`, x0 - 5, y + 2, { size: 9, font: MONO, space: 0, weight: 500, align: 'right' });
  } else label(g, 'THE WHEEL,', r.x + 9, r.y + 16, { size: 8.5 }) && label(g, 'FROM ITS SIDE', r.x + 9, r.y + 28, { size: 8.5 });
  if (v.whole) { const [hx, hy] = at(0, 5000); g.strokeStyle = 'rgba(200, 220, 240, 0.5)'; g.lineWidth = 1; g.beginPath(); g.arc(hx, hy, 2.2, 0, 7); g.stroke(); }   // the hub
  g.restore();
}

// ---- the numbers -----------------------------------------------------------------------------------------------------------
function drawNumber(g, r, name, value, unit, share, { ref = null, colour = CYAN, ok = true, dim = false, under = '', ticks = 0, big = 16 } = {}) {
  const y = r.y + r.h - 7;
  label(g, name, r.x, y - 9);
  const uw = text(g, unit, r.x + r.w, y - 8, { size: 10.5, colour: DIM, align: 'right', weight: 500 });
  text(g, value, r.x + r.w - uw - 5, y - 8, { size: big, colour: !ok ? AMBER : dim ? DIM : INK, align: 'right' });
  if (under) label(g, under, r.x + 32, y - 9, { size: 9.5, font: MONO, space: 0, weight: 500 });
  g.fillStyle = 'rgba(170, 200, 230, 0.16)'; box(g, r.x, y - 2, r.w, 4, 2); g.fill();
  if (share > 0.004) { g.fillStyle = ok ? colour : AMBER; box(g, r.x, y - 2, Math.max(3, r.w * share), 4, 2); g.fill(); }
  g.fillStyle = 'rgba(5, 8, 13, 0.85)';
  for (let k = 1; k < ticks; k++) g.fillRect(r.x + (r.w * k) / ticks - 0.5, y - 2, 1, 4);
  if (ref !== null) {   // the schedule's mark, under the bar and pointing at it: over it, it would stand among the figures
    const x = r.x + r.w * ref;
    g.fillStyle = PATH;
    poly(g, [[x, y + 2.5], [x - 4, y + 8], [x + 4, y + 8]], true); g.fill();
    g.fillRect(x - 0.75, y - 3, 1.5, 6);
  }
}

// ---- the head and the foot ------------------------------------------------------------------------------------------------
// What the craft is doing, large and in plain words, and where to; how far and how long; and under that the phases by the names
// a pilot has for them, a line each that fills as it is flown. tight: a phone's.
function drawHead(g, w, R, al, { hand, flash, warp, tight = false, names = true }) {
  const who = hand ? 'BY HAND' : 'AUTOLAND', big = tight ? 14 : 15.5, base = tight ? 20 : 22;
  let x = 14 + (tight && !hand ? 0 : label(g, who, 14, base - 1, { colour: hand ? CYAN : DIM }) + 9);
  const waved = R.phase === AL_PH.waveoff, right = w - 14;
  const pw = text(g, R.what, x, base, { size: big, colour: waved ? AMBER : INK, space: 0.5, font: SANS, weight: 700 });
  if (flash > 0) { g.globalAlpha = flash; g.strokeStyle = waved ? AMBER : GREEN; g.lineWidth = 1.4; box(g, x - 5, base - big + 1, pw + 9, big + 4, 4); g.stroke(); g.globalAlpha = 1; }
  x += pw + 9;
  let rx = right;
  if (R.time) rx -= text(g, R.time, rx, base, { size: big, align: 'right' }) + 12;
  if (R.toGo) rx -= text(g, R.toGo, rx, base, { size: big, align: 'right', colour: CYAN }) + 12;
  if (warp) rx -= label(g, warp, rx, base - 1, { align: 'right', colour: AMBER }) + 10;
  g.font = `600 11px ${SANS}`;
  if (g.measureText(R.where).width < rx - x) text(g, R.where, x, base, { size: 11.5, font: SANS, weight: 500, colour: DIM });
  const gap = 4, n = STEPS.length, sw = (w - 28 - gap * (n - 1)) / n, now = STEPS.indexOf(R.phase), y = tight ? 27 : 31;
  STEPS.forEach((p, i) => {
    const sx = 14 + i * (sw + gap);
    g.fillStyle = 'rgba(170, 200, 230, 0.18)'; box(g, sx, y, sw, 2.5, 1.2); g.fill();
    const f = now < 0 ? 0 : i < now ? 1 : i === now ? through(R.phase, al) : 0;
    if (f > 0) { g.fillStyle = i === now ? CYAN : 'rgba(124, 199, 255, 0.5)'; box(g, sx, y, Math.max(2.5, sw * f), 2.5, 1.2); g.fill(); }
    if (names) label(g, phaseLabel(p), sx, y + (tight ? 11.5 : 13), { size: tight ? 7.5 : 8.5, space: 0.6, colour: i === now ? CYAN : i < now ? 'rgba(188, 202, 216, 0.75)' : 'rgba(188, 202, 216, 0.45)' });
  });
}

const kg = (v) => Math.round(v).toLocaleString('en'), metres = (h) => `${h < 100 ? h.toFixed(1) : h.toFixed(0)} m`;
function drawFoot(g, w, y, R) {
  let x = 14;
  const put = (name, value) => { x += label(g, name, x, y, { size: 9.5 }) + 5; x += text(g, value, x, y, { size: 11, weight: 500 }) + 14; };
  put('HEIGHT', metres(R.height));
  put('SINK', `${Math.abs(R.sink).toFixed(1)} m/s`);
  const left = R.prop.left > 0 ? `${kg(R.prop.used)} kg used, ${kg(R.prop.left)} left once down` : `${kg(R.prop.used)} kg used: not enough to get down`;
  const vw = text(g, left, w - 14, y, { size: 11, align: 'right', weight: 500, colour: R.prop.ok ? INK : AMBER });
  label(g, 'PROPELLANT', w - 14 - vw - 6, y, { size: 9.5, align: 'right' });
}

// ---- how it was flown -------------------------------------------------------------------------------------------------------
function drawScore(g, w, h, res, kind) {
  const wide = kind === 'wide', tall = kind === 'tall', big = wide ? 40 : 30;
  // the score
  label(g, res.own ? 'YOUR APPROACH' : 'THE AUTOLAND\'S APPROACH', 14, 22, { colour: res.own ? CYAN : DIM });
  const cx = wide ? 62 : w - 40, cy = wide ? 82 : 36, rad = wide ? 36 : 24, a0 = -Math.PI * 1.25, a1 = Math.PI * 0.25, f = res.score / 100;
  g.lineCap = 'round'; g.lineWidth = wide ? 5 : 3.5;
  g.strokeStyle = 'rgba(170, 200, 230, 0.18)'; g.beginPath(); g.arc(cx, cy, rad, a0, a1); g.stroke();
  g.strokeStyle = res.score >= 85 ? GREEN : res.score >= 60 ? CYAN : AMBER; g.beginPath(); g.arc(cx, cy, rad, a0, a0 + (a1 - a0) * Math.max(0.02, f)); g.stroke();
  g.lineCap = 'butt';
  text(g, String(res.score), cx, cy + big * 0.27, { size: big * 0.78, align: 'center', font: SANS, weight: 600 });
  label(g, 'OF 100', cx, cy + rad + 2, { size: wide ? 8.5 : 7.5, align: 'center' });
  // the way down: how far off the path (up and down) and the line (side to side), from where it was judged to the pad, a dot of
  // each shaded; and under them a light for each gate, green for one flown through
  const tr = wide ? { x: 128, y: 28, w: w - 128 - 228, h: 74 } : tall ? { x: 14, y: 32, w: w - 100, h: 62 } : { x: 14, y: 32, w: w - 100, h: h - 92 };
  const X = (s) => tr.x + tr.w * (1 - Math.min(s, res.from) / res.from), half = (tr.h - 8) / 4;
  [['UP, DOWN', (p) => p.gs / DOT.gs, CYAN], ['TO THE SIDES', (p) => -p.loc / DOT.loc, WEIGHT]].forEach(([name, of, colour], i) => {
    const mid = tr.y + half + i * (2 * half + 8), Y = (v) => mid - Math.max(-2, Math.min(2, v)) * (half / 2);
    g.fillStyle = 'rgba(111, 224, 138, 0.09)'; g.fillRect(tr.x, Y(1), tr.w, Y(-1) - Y(1));
    g.strokeStyle = LINE; g.lineWidth = 1; poly(g, [[tr.x, mid], [tr.x + tr.w, mid]]); g.stroke();
    g.strokeStyle = colour; g.lineWidth = 1.5; poly(g, res.at.map((p) => [X(p.s), Y(of(p))])); g.stroke();
    if (half > 12) label(g, name, tr.x + 4, Y(2) + 8, { size: 8 });
  });
  GATES.forEach((q, i) => { const how = res.gates.each[i]; if (!how) return; g.fillStyle = how === 1 ? GREEN : AMBER; g.beginPath(); g.arc(X(q.s), tr.y + tr.h + 11, 2.4, 0, 7); g.fill(); });
  // the facts, and what to make of them
  const touch = `${res.touch.sink.toFixed(2)} m/s, ${res.touch.off.toFixed(1)} m off`, gates = `${res.gates.clean} of ${res.gates.flown}`, most = (v, unit) => `${Math.abs(v).toFixed(1)} ${unit} at the most`;
  if (wide) {
    [['GATES', gates], ['UP, DOWN', most(res.worst.gs.v, 'm')], ['SIDES', most(res.worst.loc.v, 'm')], ['SPEED', most(res.worst.fast.v, 'm/s')], ['TOUCH', touch]].forEach(([n, v], i) => {
      const y = 38 + i * 18; label(g, n, w - 214, y, { size: 9 }); text(g, v, w - 14, y, { size: 11, align: 'right', weight: 500 });
    });
    g.strokeStyle = LINE; g.lineWidth = 1; poly(g, [[14, h - 37], [w - 14, h - 37]]); g.stroke();
  } else { const y = tall ? h - 38 : h - 33; label(g, 'TOUCH', 14, y, { size: 9 }); text(g, touch, 56, y, { size: 10.5, weight: 500 }); text(g, `${gates} gates`, w - 14, y, { size: 10.5, align: 'right', weight: 500 }); }
  text(g, res.say, 14, h - (wide ? 15 : 14), { size: wide ? 13 : 11.5, font: SANS, weight: 500, colour: INK });
}

// ---- the panel ---------------------------------------------------------------------------------------------------------------
export class Panel {
  constructor(hud) {
    this.el = document.createElement('div');
    this.el.id = 'autoland-panel';
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'The autoland\'s instrument');
    this.el.appendChild(this.canvas);
    hud.appendChild(this.el);
    this.g = this.canvas.getContext('2d');
    this.shown = false;
    this.phase = -1;
    this.flash = 0;
  }

  hide() { if (this.shown) { this.el.style.display = 'none'; this.shown = false; this.phase = -1; } }

  // at: placePanel's; the readouts s, al, ra, d (the deck's); more: { cue, sigmaAt, flown, pitch, drift, hand, warp, dt, score }.
  draw(at, s, al, ra, d, more) {
    if (!this.shown) { this.el.style.display = 'block'; this.shown = true; }
    const key = `${at.x | 0},${at.y | 0},${at.w | 0},${at.h | 0}`, dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (this.key !== key) { this.key = key; Object.assign(this.el.style, { left: `${at.x | 0}px`, top: `${at.y | 0}px`, width: `${at.w | 0}px`, height: `${at.h | 0}px` }); }
    const w = at.w | 0, h = at.h | 0, W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const g = this.g, R = readings(s, al, ra);
    if (R.phase !== this.phase) { this.flash = this.phase < 0 ? 0 : 1; this.phase = R.phase; }
    this.flash = Math.max(0, this.flash - more.dt / 5);   // a new phase is boxed for five seconds, as an airliner's is
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (more.score) { drawScore(g, w, h, more.score, at.kind); return; }
    const wide = at.kind === 'wide', tall = at.kind === 'tall';
    drawHead(g, w, R, al, { hand: more.hand, flash: Math.min(1, this.flash * 2), warp: more.warp, tight: !wide, names: wide || tall });
    const over = R.phase >= AL_PH.hover && R.phase <= AL_PH.landed;
    const gate = (r) => (over ? drawPlan(g, r, al.toGo, al.loc, more.drift) : drawGate(g, r, R, more.cue));
    const wheel = (r) => drawWheel(g, r, al, R, more);
    // where it is from the path, under the gate: for a person flying, which way to go; over the pad, from its middle
    const off = (x, y, size) => label(g, over ? `${Math.hypot(al.toGo, al.loc).toFixed(1)} m off pad centre` : !R.meets ? R.felt : more.hand ? goText(al) : R.off, x, y, { font: MONO, size, space: 0, weight: 500, align: 'center', colour: over || !R.meets ? DIM : !R.gate.ok ? AMBER : more.hand && goText(al) !== 'on the path' ? PATH : DIM });
    const speed = (r, big) => drawNumber(g, r, 'SPEED', R.speed.text, 'm/s', R.speed.share, { ref: R.speed.ref, ok: R.speed.ok, big });
    const weight = (r, big) => drawNumber(g, r, 'WEIGHT', R.pull.value.toFixed(2), 'g', R.pull.share, { colour: WEIGHT, ticks: 4, big });
    const air = (r, big, under) => drawNumber(g, r, 'AIR', R.air.text, '%', R.air.sigma, { colour: `rgb(${AIR.join(', ')})`, under: under ? R.air.under : '', dim: !(R.air.sigma > 0), big });
    if (wide) {
      const nw = 178, gw = 124, top = 53, nx = w - 14 - nw;
      gate({ x: 14, y: top, w: gw, h: gw / 2 });
      off(14 + gw / 2, top + gw / 2 + 15, 10);
      wheel({ x: 14 + gw + 14, y: top - 2, w: w - 28 - gw - nw - 32, h: h - top - 25 });
      speed({ x: nx, y: top - 5, w: nw, h: 29 }, 16);
      weight({ x: nx, y: top + 25, w: nw, h: 29 }, 16);
      air({ x: nx, y: top + 55, w: nw, h: 29 }, 16, true);
      drawFoot(g, w, h - 10, R);
    } else {
      const top = tall ? 44 : 36, y = h - 42, gh = tall ? 56 : Math.min(58, y - top - 4), gw = gh * 2, cols = (w - 28 - (tall ? 24 : 20)) / 3, step = cols + (tall ? 12 : 10), big = tall ? 14 : 12.5;
      gate({ x: 14, y: top, w: gw, h: gh });
      wheel({ x: 14 + gw + 10, y: top, w: w - 28 - gw - 10, h: gh });
      if (tall) {   // a line for the height and the sink, which a phone's screen has nowhere else
        off(14 + gw / 2, top + gh + 13, 9.5);
        const v = `${Math.abs(R.sink).toFixed(1)} m/s`, vw = text(g, v, w - 14, top + gh + 13, { size: 10.5, align: 'right', weight: 500 }), sx = w - 14 - vw - 5, sw = label(g, 'SINK', sx, top + gh + 13, { size: 9, align: 'right' });
        const hx = sx - sw - 14, hw = text(g, metres(R.height), hx, top + gh + 13, { size: 10.5, align: 'right', weight: 500 });
        label(g, 'HEIGHT', hx - hw - 5, top + gh + 13, { size: 9, align: 'right' });
      }
      speed({ x: 14, y, w: cols, h: 36 }, big);
      weight({ x: 14 + step, y, w: cols, h: 36 }, big);
      air({ x: 14 + 2 * step, y, w: cols, h: 36 }, big, false);
    }
  }
}
