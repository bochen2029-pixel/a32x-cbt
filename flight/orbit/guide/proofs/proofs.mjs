#!/usr/bin/env node
// proofs.mjs: three languages for the manual, each on the same three pages (a plate, a drawing, a procedure), made
// from the same geometry and the same flight, to look at side by side and choose between. A, the Line; B, the
// Sheet; C, the Wall. What was chosen, and why, is in ../src/manual.css's header. Kept as the record. MIT.
//
//   node proofs.mjs <folder of fonts: node_modules> <folder of plates> <out folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, LOAD_MS, SHOT_MS } from '../src/page.mjs';
import { climb, ride, RING } from '../src/flight.mjs';
import { lineOf, linePath, PAGE } from '../src/horizon.mjs';
import { C, W, arc, at, clip, curve, dim, dot, el, esc, fill, g, glow, leader, line, linear, lines, n, polar, radial, ringAt, spark, stroke, svg, text } from '../src/pen.mjs';
import { faces } from './fonts.mjs';

const [, , fontDir, plateDir, outDir] = process.argv.map((a, i) => (i > 1 ? resolve(a) : a));
mkdirSync(outDir, { recursive: true });
const D = Math.PI / 180, G0 = 9.80665, w2 = RING.spin ** 2;
const track = (await climb()).track, lift = await ride();
const plate = (name) => pathToFileURL(join(plateDir, `${name}.jpg`)).href;

// ---- what every version draws, by a style ----------------------------------------------------------------
// The Ring face on, from the side the craft comes in on; up is spoke 0, spinward is clockwise.
function wheel(cx, cy, k, S) {
  const R = (m) => m * k, out = [];
  const deck = RING.deck, a0 = deck.angle * D, half = deck.arc / 2 / RING.floor;
  out.push(fill(`${arc(cx, cy, R(RING.hull), 0, 2 * Math.PI)}${arc(cx, cy, R(RING.rim), 0, 2 * Math.PI)}`, { c: S.ring, o: S.band, rule: 'evenodd' }));
  for (const r of [RING.hull, RING.rim]) out.push(stroke(arc(cx, cy, R(r), 0, 2 * Math.PI), { w: S.thin, c: S.ink, o: 0.8 }));
  out.push(stroke(arc(cx, cy, R(RING.roof), a0 + half, a0 - half + 2 * Math.PI), { w: S.hair, c: S.ink, o: 0.6 }));
  out.push(S.glow ? glow(arc(cx, cy, R(RING.floor), 0, 2 * Math.PI), { w: 1, c: S.ring, reach: 8 }) : stroke(arc(cx, cy, R(RING.floor), 0, 2 * Math.PI), { w: S.heavy, c: S.ring }));
  for (let i = 0; i < RING.spokes; i++) {
    const a = (i / RING.spokes) * 2 * Math.PI, e = RING.spoke / 2;
    for (const s of [-1, 1]) {
      const p = (r) => { const [x, y] = polar(cx, cy, R(r), a); return [x + s * R(e) * Math.cos(a), y + s * R(e) * Math.sin(a)]; };
      out.push(stroke(line([p(RING.collar.r), p(RING.roof)]), { w: S.hair, c: S.ink, o: 0.85 }));
    }
    const m = a + Math.PI / RING.spokes;
    out.push(stroke(line([polar(cx, cy, R(RING.radiators.r0), m), polar(cx, cy, R(RING.radiators.r1), m)]), { w: S.hair, c: S.ink, o: 0.6 }));
  }
  for (const r of [RING.hub, RING.collar.r]) out.push(ringAt(cx, cy, R(r), { w: S.thin, c: S.ink }));
  for (const s of [-1, 1]) out.push(stroke(line([polar(cx, cy, R(RING.roof), a0 + s * half), polar(cx, cy, R(RING.floor), a0 + s * half)]), { w: S.thin * 1.6, c: S.ink }));
  for (let p = 0; p < deck.pads; p++) out.push(dot(...polar(cx, cy, R(RING.floor - 45), a0 + ((p - 1) * deck.padSpacing) / RING.floor), 1.1, S.ink));
  return out.join('');
}
// Cut through a spoke, the axis at the left, and under it the weight at each distance from the axis.
function hubToFloor(x0, y0, k, S, { yg, hg }) {
  const X = (r) => x0 + r * k, Y = (y) => y0 + y * k, H = RING.width / 2, out = [];
  const box = (r0, r1, ya, yb) => line([[X(r0), Y(ya)], [X(r1), Y(ya)], [X(r1), Y(yb)], [X(r0), Y(yb)]], true);
  out.push(stroke(line([[X(0), Y(-RING.port - 160)], [X(0), Y(RING.port + RING.mast.length + 60)]]), { w: S.hair, c: S.ink, o: 0.7, dash: '7 2.5 1.5 2.5' }));
  out.push(stroke(box(0, RING.hub, -RING.port, RING.port), { w: S.thin, c: S.ink }), stroke(box(0, RING.collar.r, -RING.collar.half, RING.collar.half), { w: S.thin, c: S.ink }));
  out.push(stroke(box(RING.radiators.r0, RING.radiators.r1, RING.radiators.y0, RING.radiators.y1), { w: S.hair, c: S.ink, o: 0.75 }), stroke(box(0, RING.mast.r, RING.port, RING.port + RING.mast.length), { w: S.hair, c: S.ink }));
  for (let i = 0; i < RING.arrays.count; i++) { const y = RING.arrays.first + i * RING.arrays.step; out.push(stroke(line([[X(RING.arrays.root), Y(y)], [X(RING.arrays.root + RING.arrays.span), Y(y)]]), { w: S.thin * 1.4, c: S.ink })); }
  out.push(stroke(box(RING.collar.r, RING.roof, -RING.spoke / 2, RING.spoke / 2), { w: S.thin, c: S.ink }));
  const bay = 280; let zig = [];
  for (let r = RING.collar.r, i = 0; r <= RING.roof; r += bay, i++) zig.push([X(Math.min(r, RING.roof)), Y(i % 2 ? RING.spoke / 2 : -RING.spoke / 2)]);
  out.push(stroke(line(zig), { w: S.hair, c: S.ink, o: 0.55 }));
  out.push(fill(`${box(RING.rim, RING.hull, -H, H)}`, { c: S.ring, o: S.band }));
  for (const s of [-1, 1]) out.push(stroke(box(RING.rim, RING.hull, s * H, s * (H - 30)), { w: S.thin, c: S.ink }));
  out.push(stroke(line([[X(RING.hull), Y(-H)], [X(RING.hull), Y(H)]]), { w: S.thin, c: S.ink }), stroke(line([[X(RING.roof), Y(-H)], [X(RING.roof), Y(H)]]), { w: S.hair, c: S.ink, dash: '2.4 1.6' }));
  const floor = line([[X(RING.floor), Y(-H + 30)], [X(RING.floor), Y(H - 30)]]);
  out.push(S.glow ? glow(floor, { w: 1.2, c: S.ring, reach: 8 }) : stroke(floor, { w: S.heavy, c: S.ring }));
  // the lift, every thirty seconds of its ride, by the core
  for (let i = 0; i < lift.length; i += 30) out.push(dot(X(lift[i].liftR), Y(48), 1.25, S.path));
  // the weight
  const gy = (v) => yg - (v * hg);
  out.push(stroke(line([[X(0), yg], [X(RING.hull), yg]]), { w: S.hair, c: S.ink, o: 0.7 }));
  const at1 = (w2 * RING.floor) / G0;
  out.push(fill(line([[X(0), yg], [X(RING.floor), yg], [X(RING.floor), gy(at1)]], true), { c: S.path, o: 0.1 }));
  const wl = line([[X(0), yg], [X(RING.floor), gy(at1)]]);
  out.push(stroke(wl, { w: S.heavy, c: S.path }));
  return { art: out.join(''), X, Y, gy };
}
const gAt = (r) => (w2 * r) / G0;

// ================================================================ A, the Line
const SA = { ink: C.ink, ring: C.ring, path: C.path, hair: 0.3, thin: 0.5, heavy: 1.4, band: 0.1, glow: true };
function ground(where, c, { sky = 0.17, below = 0.5, id }) {
  const d = linePath(where), y = lineOf(where)(PAGE.w / 2);
  return svg(PAGE.w, PAGE.h, [el('defs', {}, linear(`s${id}`, [0, y], [0, y - 260], [[0, c, sky], [0.35, c, sky * 0.35], [1, c, 0]]) + linear(`g${id}`, [0, y], [0, y + 60], [[0, c, below], [0.25, c, below * 0.3], [1, c, 0.02]])),
    el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: `url(#s${id})` }), el('path', { d: linePath(where, { close: true }), fill: C.night }), el('path', { d: linePath(where, { close: true }), fill: `url(#g${id})` }),
    glow(d, { w: 0.9, c, reach: 7 })], { x: 0, y: 0 });
}
function strip(where, id, left, right) {
  const y = lineOf(where), pts = []; for (let x = 0; x <= PAGE.w; x += 12) pts.push([x, y(x) - 7]);
  return svg(PAGE.w, PAGE.h, [el('defs', {}, el('path', { id: `p${id}`, d: line(pts) })),
    `<text class="f-label" font-size="8.4" fill="${C.ink}"><textPath href="#p${id}" startOffset="44">${esc(left).replace(/ {3}/g, '\u2003')}</textPath></text>`,
    `<text class="f-mono" font-size="7.8" fill="${C.soft}" text-anchor="end"><textPath href="#p${id}" startOffset="820">${esc(right).replace(/ {3}/g, '\u2003\u00b7\u2003')}</textPath></text>`], { x: 0, y: 0 });
}
const A = [];
A.push(`<section class="page a"><img src="${plate('p-sunrise')}" class="bleed" alt="">
  <h1 style="left:548pt;top:52pt;width:280pt">The Ring</h1>
  <p style="left:550pt;top:112pt;width:236pt">Twenty-five kilometres ahead: a wheel ten kilometres across, turning once every 142 seconds. At its rim you weigh what you weigh at home. At its hub you weigh nothing, and that is where the door is.</p>
  ${strip({ h: 500000 }, 'a1', '4   The Ring', '00:12:55   500.0 km   7.62 km/s   0.00 g')}</section>`);
{
  const where = { ring: 5000, span: 1500 };
  const cx = 232, cy = 306, k = 176 / RING.hull, art = [wheel(cx, cy, k, SA)];
  // a turn, by its seconds
  const period = (2 * Math.PI) / RING.spin, r1 = 186;
  for (let t = 0; t < period - 5; t += 10) { const a = RING.spin * t; art.push(stroke(line([polar(cx, cy, r1, a), polar(cx, cy, r1 + (t % 30 === 0 ? 7 : 4), a)]), { w: 0.4, c: C.soft })); if (t % 30 === 0) { const [tx, ty] = polar(cx, cy, r1 + 14.5, a); art.push(text(tx, ty + 2.6, t === 0 ? '0 s' : String(t), { size: 7.4, face: 'mono', c: C.soft, anchor: 'middle' })); } }
  art.push(stroke(arc(cx, cy, r1, 0.06, RING.spin * 26), { w: 1, c: C.ink }), fill(line([polar(cx, cy, r1 - 3, RING.spin * 26), polar(cx, cy, r1 + 3, RING.spin * 26), polar(cx, cy, r1, RING.spin * 26 + 0.045)], true), { c: C.ink }));
  const p = polar(cx, cy, (RING.floor - 45) * k, 30 * D);
  art.push(leader([p, [p[0] + 38, p[1] - 30], [p[0] + 46, p[1] - 30]], 'flight deck', { size: 8.4 }));
  art.push(leader([polar(cx, cy, 5.5, 200 * D), [cx - 34, cy + 40], [cx - 42, cy + 40]], 'hub', { size: 8.4 }));
  const x0 = 468, k2 = 346 / RING.hull, S2 = hubToFloor(x0, 186, k2, SA, { yg: 452, hg: 118 });
  art.push(S2.art);
  art.push(text(S2.X(0) - 5, S2.Y(-RING.port - 110), 'axis', { size: 8, anchor: 'end' }));
  art.push(leader([[S2.X(80), S2.Y(-RING.port)], [S2.X(420), 118], [S2.X(520), 118]], 'port', { size: 8.4 }));
  art.push(leader([[S2.X(RING.arrays.root + 200), S2.Y(690)], [S2.X(760), S2.Y(690)]], 'solar mast, held still', { size: 8.4 }));
  art.push(text(S2.X(2400), S2.Y(-90), 'spoke, 70 m square', { size: 8.4, anchor: 'middle' }), text(S2.X(2400), S2.Y(48) + 14, 'the lift, every 30 s of its ride', { size: 8.4, anchor: 'middle' }));
  art.push(text(S2.X(4850), S2.Y(-560), 'floor', { size: 8.4, anchor: 'end', c: C.ink }));
  const pt = (r, lab, sub, dx = 6, dy = -7, an = 'start') => [stroke(line([[S2.X(r), S2.gy(gAt(r))], [S2.X(r), 452]]), { w: 0.3, c: C.soft, o: 0.6 }), dot(S2.X(r), S2.gy(gAt(r)), 2, C.ink), text(S2.X(r) + dx, S2.gy(gAt(r)) + dy, lab, { size: 9, face: 'label', c: C.ink, anchor: an }), text(S2.X(r) + dx, S2.gy(gAt(r)) + dy - 11, sub, { size: 8.4, face: 'mono', c: C.soft, anchor: an })].join('');
  art.push(pt(150, 'lobby', '0.03 g', 3, -9), pt(2500, 'half way', '0.50 g', -6, -8, 'end'), pt(5000, 'floor', '1.00 g', -8, -6, 'end'));
  for (const r of [0, 1000, 2000, 3000, 4000, 5000]) art.push(stroke(line([[S2.X(r), 452], [S2.X(r), 456]]), { w: 0.4, c: C.soft }), text(S2.X(r), 466, r === 0 ? '0' : `${r / 1000}`, { size: 7.8, face: 'mono', anchor: 'middle' }));
  art.push(text(S2.X(2500), 482, 'kilometres from the axis', { size: 8.4, anchor: 'middle' }));
  A.push(`<section class="page a">${ground(where, C.ring, { id: 'a2', sky: 0.12, below: 0.35 })}${svg(864, 576, art, { x: 0, y: 0, label: 'The Ring face on, and cut from its hub to its floor, with the weight at every distance from the axis' })}
  <h1 style="left:44pt;top:34pt;width:500pt">Hub to floor</h1>
  <p class="big" style="left:468pt;top:284pt;width:330pt"></p>
  ${strip(where, 'a2', '4   The Ring', 'on the floor   221.5 m/s   1.00 g')}</section>`);
}
{
  const where = { h: 0 }, y0 = lineOf(where)(0), k = 776 / 4085, X = (m) => 44 + m * k, Y = (h) => y0 - h * k;
  const roll = track.filter((m) => m.t >= 20 && m.downrange <= 4300), first = (f) => track.find(f), alt = (m) => Math.max(0, m.alt - 3);
  const rot = first((m) => m.phase >= 2), off = first((m) => m.t > 21 && m.onGround < 0.5), m300 = first((m) => m.t > 21 && m.alt > 300);
  const art = [];
  art.push(glow(curve(roll.map((m) => [X(m.downrange), Y(alt(m))])), { w: 1.5, c: C.path, reach: 9 }));
  for (let t = 20; t <= 60; t++) { const m = track.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)); if (m.downrange < 4400) art.push(dot(X(m.downrange), Y(alt(m)), 1.15, C.ink)); }
  for (let d = 0; d <= 4000; d += 500) art.push(stroke(line([[X(d), y0 + 3], [X(d), y0 + (d % 1000 ? 6 : 9)]]), { w: 0.4, c: C.soft }), d % 1000 || d === 4000 ? '' : text(X(d), y0 + 19, d === 0 ? '0' : `${d / 1000} km`, { size: 7.6, face: 'mono', anchor: 'middle' }));
  art.push(text(X(4085), y0 + 19, 'end of 17C', { size: 8, anchor: 'end' }), stroke(line([[X(4085), y0], [X(4085), y0 + 9]]), { w: 0.8, c: C.ink }));
  const mark = (no, m, up, label, sub) => { const x = X(m.downrange), y = Y(alt(m)); return [stroke(line([[x, y - 4], [x, y - up]]), { w: 0.35, c: C.soft }), text(x + 5, y - up + 6, label, { size: 9, c: C.ink }), text(x + 5, y - up + 17, sub, { size: 8, face: 'mono' }), ringAt(x, y - up - 7, 7, { w: 0.6, c: C.ink }), text(x, y - up - 4, String(no), { size: 8, face: 'mono', c: C.ink, anchor: 'middle' })].join(''); };
  art.push(mark(3, roll[0], 74, 'full throttle', '1.2 g along the runway'), mark(4, rot, 74, 'pull', `${rot.tas.toFixed(0)} m/s  ${rot.downrange.toFixed(0)} m`), mark(5, off, 74, 'wheels off', `${off.tas.toFixed(0)} m/s  ${off.downrange.toFixed(0)} m`), mark(6, m300, 60, 'turn left', `${m300.tas.toFixed(0)} m/s, 300 m up`));
  const step = (i, x, y, key, t) => `<div class="step" style="left:${x}pt;top:${y}pt"><i>${i}</i><kbd>${key}</kbd><span>${t}</span></div>`;
  A.push(`<section class="page a day">${ground(where, '#9cc8f2', { id: 'a3', sky: 0.3, below: 0.22 })}${svg(864, 576, art, { x: 0, y: 0, label: 'The take-off along runway 17C, to scale, a mark every second' })}
  <h1 style="left:44pt;top:34pt;width:600pt">Take-off, by hand</h1>
  ${step(1, 44, 112, 'Space', 'Take the controls. The crew lets go; the brakes stay on.')}
  ${step(2, 308, 112, 'B', 'Let the brakes go. The status line stops asking.')}
  ${step(3, 572, 112, 'Z', 'Full throttle. She weighs sixty tonnes and pushes with seventy-two.')}
  ${step(4, 44, 186, 'S', 'At 95 m/s, pull. Do not wait for the end of the runway; there are three kilometres of it left.')}
  ${step(5, 308, 186, 'G', 'Gear up, once the wheels are off. With weight on them they stay locked.')}
  ${step(6, 572, 186, 'A', 'Left, to 090. Let go at thirty degrees and the law holds the bank for you.')}
  ${strip(where, 'a3', '3   The climb', '00:00:18   0 m   95 m/s   1.2 g')}</section>`);
}

// ================================================================ B, the Sheet
const SB = { ink: '#e8e6e1', ring: '#ff7a33', path: '#ff7a33', hair: 0.35, thin: 0.55, heavy: 1.5, band: 0.12, glow: false };
const B = [];
const frame = (no, title, sub) => {
  const out = [], M = 18, w = 864, h = 576, cols = 8, rows = 6;
  out.push(stroke(line([[M, M], [w - M, M], [w - M, h - M], [M, h - M]], true), { w: 0.5, c: SB.ink, o: 0.6 }), stroke(line([[M + 12, M + 12], [w - M - 12, M + 12], [w - M - 12, h - M - 12], [M + 12, h - M - 12]], true), { w: 0.9, c: SB.ink }));
  for (let i = 0; i < cols; i++) { const x = M + 12 + ((i + 0.5) * (w - 2 * M - 24)) / cols; for (const y of [M + 8.6, h - M - 3.6]) out.push(text(x, y, String(i + 1), { size: 7, face: 'b', c: SB.ink, anchor: 'middle' })); }
  for (let i = 0; i < rows; i++) { const y = M + 12 + ((i + 0.5) * (h - 2 * M - 24)) / rows; for (const x of [M + 6, w - M - 6]) out.push(text(x, y + 2.5, 'ABCDEF'[i], { size: 7, face: 'b', c: SB.ink, anchor: 'middle' })); }
  const bx = w - M - 12 - 236, by = h - M - 12 - 58;
  out.push(el('rect', { x: bx, y: by, width: 236, height: 58, fill: '#1b1d20', stroke: SB.ink, 'stroke-width': 0.9 }), stroke(line([[bx, by + 34], [bx + 236, by + 34]]) + line([[bx + 78, by + 34], [bx + 78, by + 58]]) + line([[bx + 157, by + 34], [bx + 157, by + 58]]), { w: 0.5, c: SB.ink, o: 0.7 }));
  out.push(text(bx + 8, by + 22, title, { size: 17, face: 'bt', c: SB.ink }), text(bx + 8, by + 50, sub[0], { size: 8, face: 'b', c: SB.ink }), text(bx + 86, by + 50, sub[1], { size: 8, face: 'b', c: SB.ink }), text(bx + 165, by + 50, no, { size: 8, face: 'b', c: SB.ring }));
  return out.join('');
};
B.push(`<section class="page b"><img src="${plate('p-sunrise')}" style="position:absolute;left:30pt;top:30pt;width:804pt;height:516pt;object-fit:cover;filter:none" alt="">${svg(864, 576, frame('SHEET 4-01', 'THE RING', ['500 km', '32.84°']), { x: 0, y: 0 })}</section>`);
{
  const art = [frame('SHEET 4-02', 'HUB TO FLOOR', ['1 : 14,500', 'section, face'])];
  art.push(wheel(216, 268, 168 / RING.hull, SB));
  art.push(dim([216 - 168, 456], [216 + 168, 456], '10,080', { c: SB.ink, face: 'b', size: 9 }), stroke(line([[48, 268], [48, 460]]) + line([[384, 268], [384, 460]]), { w: 0.3, c: SB.ink, o: 0.6 }));
  const S2 = hubToFloor(462, 158, 350 / RING.hull, SB, { yg: 420, hg: 112 });
  art.push(S2.art);
  art.push(dim([S2.X(0), 258], [S2.X(5000), 258], '5,000', { c: SB.ink, face: 'b', size: 9 }), dim([S2.X(5040) + 14, S2.Y(-500)], [S2.X(5040) + 14, S2.Y(500)], '1,000', { c: SB.ink, face: 'b', size: 9 }));
  for (const [r, l] of [[150, '0.03 g LOBBY'], [2500, '0.50 g'], [5000, '1.00 g FLOOR']]) art.push(ringAt(S2.X(r), S2.gy(gAt(r)), 2.4, { w: 0.8, c: SB.ink, bg: '#1b1d20' }), text(S2.X(r) - 6, S2.gy(gAt(r)) - 6, l, { size: 9, face: 'b', c: SB.ink, anchor: r > 1000 ? 'end' : 'start' }));
  for (let r = 0; r <= 5000; r += 1000) art.push(text(S2.X(r), 432, String(r), { size: 8, face: 'b', c: SB.ink, anchor: 'middle' }));
  art.push(lines(48, 488, ['1  ALL DIMENSIONS IN METRES. SPIN 0.0443 rad/s, ONE TURN IN 141.8 s, CLOCKWISE FROM THE PORT.', '2  WEIGHT IS THE SPIN ALONE: ω²r. FLOOR SPEED 221.5 m/s.', '3  FLIGHT DECK: 1,500 OF ARC CENTRED 30° ROUND FROM SPOKE 0. THREE PADS, 400 APART.', '4  SOLAR MAST AND ARRAYS DO NOT TURN.'], { size: 8, face: 'b', c: SB.ink, lead: 11.5 }));
  B.push(`<section class="page b">${svg(864, 576, art, { x: 0, y: 0 })}</section>`);
}
{
  const rows = [['1', 'SPACE', 'TAKE THE CONTROLS', 'The crew lets go. The brakes stay on.', '0 m'], ['2', 'B', 'BRAKES OFF', 'The status line stops asking.', '0 m'], ['3', 'Z', 'THROTTLE FULL', '706 kN on 60 t.', '0 m'], ['4', 'S', 'PULL AT 95 m/s', 'Three kilometres of runway remain.', '671 m'], ['5', 'G', 'GEAR UP', 'Only once the wheels are off.', '1,160 m'], ['6', 'A', 'LEFT TO 090', 'Let go at 30° of bank: the law holds it.', '300 m up']];
  const art = [frame('SHEET 3-01', 'TAKE-OFF BY HAND', ['KDFW 17C', '180.3° true'])];
  rows.forEach((r, i) => { const y = 78 + i * 46; art.push(stroke(line([[48, y + 18], [816, y + 18]]), { w: 0.35, c: SB.ink, o: 0.5 }), text(50, y + 6, r[0], { size: 22, face: 'bt', c: SB.ring }), el('rect', { x: 92, y: y - 12, width: 62, height: 22, rx: 2, fill: 'none', stroke: SB.ink, 'stroke-width': 0.8 }), text(123, y + 3.4, r[1], { size: 11, face: 'b', c: SB.ink, anchor: 'middle' }), text(178, y + 5, r[2], { size: 17, face: 'bt', c: SB.ink }), text(420, y + 4, r[3], { size: 11, face: 'bn', c: SB.ink }), text(816, y + 4, r[4], { size: 11, face: 'b', c: SB.ring, anchor: 'end' })); });
  const k = 768 / 4085, y0 = 448, roll = track.filter((m) => m.t >= 20 && m.downrange <= 4085);
  art.push(stroke(line([[48, y0], [816, y0]]), { w: 2.2, c: SB.ink }), stroke(curve(roll.map((m) => [48 + m.downrange * k, y0 - 3 - Math.max(0, m.alt - 3) * k * 0.42])), { w: 1.5, c: SB.ring }), text(48, y0 + 14, '17C', { size: 9, face: 'b', c: SB.ink }));
  B.push(`<section class="page b">${svg(864, 576, art, { x: 0, y: 0 })}</section>`);
}

// ================================================================ C, the Wall
const Cc = { day: '#efebe3', night: '#0b0b0c', red: '#ff4a1f' };
const Cs = [];
Cs.push(`<section class="page c night"><img src="${plate('p-sunrise')}" class="bleed" alt=""><h1 style="left:470pt;top:356pt;width:380pt;color:#fff">the<br>ring</h1><div class="num" style="left:560pt;top:34pt;color:#fff">4</div></section>`);
{
  const S = { ink: Cc.day, ring: Cc.red, path: Cc.red, hair: 0.5, thin: 0.9, heavy: 3, band: 0.9, glow: false };
  const art = [fill('M0 0H470L330 576H0Z', { c: Cc.day })];
  const Sd = { ...S, ink: Cc.night };
  art.push(`<defs>${clip('cl', 'M0 0H470L330 576H0Z')}${clip('cr', 'M470 0H864V576H330Z')}</defs>`, g({ 'clip-path': 'url(#cl)' }, wheel(400, 300, 250 / RING.hull, Sd)), g({ 'clip-path': 'url(#cr)' }, wheel(400, 300, 250 / RING.hull, S)));
  Cs.push(`<section class="page c night">${svg(864, 576, art, { x: 0, y: 0 })}<h1 style="left:30pt;top:22pt;width:300pt;color:${Cc.night};font-size:58pt">hub to<br>floor</h1>
  <div class="fig" style="left:690pt;top:50pt"><b>0.03 g</b>in the lobby, 150 m from the axis</div><div class="fig" style="left:690pt;top:216pt"><b>0.50 g</b>half way down a spoke</div><div class="fig" style="left:690pt;top:382pt;color:${Cc.red}"><b>1.00 g</b>on the floor, 5 km out</div></section>`);
}
Cs.push(`<section class="page c dayp"><h1 style="left:30pt;top:22pt;width:560pt;color:${Cc.night};font-size:58pt">take-off,<br>by hand</h1>
  <ol class="wall">${[['Space', 'Take the controls'], ['B', 'Brakes off'], ['Z', 'Full throttle'], ['S', 'Pull at 95 m/s'], ['G', 'Gear up'], ['A', 'Left to 090']].map(([k, t], i) => `<li><em>${i + 1}</em><b>${t}</b><kbd>${k}</kbd></li>`).join('')}</ol>
  ${svg(864, 90, [fill('M0 40H864V90H0Z', { c: Cc.night }), stroke(curve(track.filter((m) => m.t >= 20 && m.downrange < 4085).map((m) => [30 + (m.downrange * 804) / 4085, 40 - Math.max(0, m.alt - 3) * 0.04])), { w: 4, c: Cc.red })], { x: 0, y: 486 })}</section>`);

const css = `${faces(join(fontDir), [['encode-sans-expanded', 'Encode Sans Expanded'], ['encode-sans', 'Encode Sans'], ['encode-sans-semi-condensed', 'Encode Sans Semi Condensed'], ['b612-mono', 'B612 Mono'], ['b612', 'B612'], ['iosevka', 'Iosevka'], ['barlow-condensed', 'Barlow Condensed'], ['barlow-semi-condensed', 'Barlow Semi Condensed'], ['archivo', 'Archivo'], ['instrument-sans', 'Instrument Sans']])}
@page{size:12in 8in;margin:0} *{box-sizing:border-box} html{-webkit-print-color-adjust:exact;print-color-adjust:exact} body{margin:0;background:#000}
.page{width:864pt;height:576pt;position:relative;overflow:hidden;break-after:page} .bleed{position:absolute;left:0;top:0;width:864pt;height:576pt;object-fit:cover}
.page>h1,.page>p,.page>div{position:absolute;margin:0}
.a{background:${C.night};color:${C.ink};font:400 10.6pt/1.5 "Encode Sans"} .a.day{background:linear-gradient(#0c1d33,#12304f 60%,#1b4468)}
.a h1{font:200 37pt/1.08 "Encode Sans Expanded";letter-spacing:-.005em;color:#fff} .a p{color:#d5dde5}
.f-title{font-family:"Encode Sans Expanded"}.f-label{font-family:"Encode Sans Semi Condensed"}.f-text{font-family:"Encode Sans"}.f-mono{font-family:"B612 Mono"}
.step{width:248pt;font:400 10.6pt/1.45 "Encode Sans";padding-left:30pt;color:#dde5ec} .step i{position:absolute;left:0;top:1pt;width:15pt;height:15pt;border:.6pt solid ${C.ink};border-radius:50%;font:400 8pt/14pt "B612 Mono";text-align:center;color:#fff} .step kbd{display:inline-block;font:400 10pt/1 "B612 Mono";border:.6pt solid #a9c3dc;border-radius:3pt;padding:3pt 6pt 3pt;margin-right:7pt;color:#fff}
.b{background:#1b1d20;color:#e8e6e1}.f-b{font-family:"Iosevka"}.f-bt{font-family:"Barlow Condensed";font-weight:500;letter-spacing:.03em}.f-bn{font-family:"Barlow Semi Condensed"}
.c h1{font:700 118pt/.82 "Archivo";letter-spacing:-.05em}.c.night{background:${Cc.night};color:${Cc.day}}.c.dayp{background:${Cc.day};color:${Cc.night}}.c .num{font:700 200pt/.8 "Archivo";letter-spacing:-.05em}
.fig{width:150pt;font:400 11pt/1.3 "Instrument Sans"} .fig b{display:block;font:700 40pt/1 "Archivo";letter-spacing:-.04em}
.wall{position:absolute;left:30pt;top:160pt;width:804pt;margin:0;padding:0;list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:0 40pt}.wall li{border-top:2pt solid ${Cc.night};padding:12pt 0 22pt;display:flex;align-items:baseline;gap:12pt}.wall em{font:700 34pt/1 "Archivo";color:${Cc.red}}.wall b{font:600 24pt/1 "Archivo";letter-spacing:-.03em;flex:1}.wall kbd{font:600 13pt/1 "Instrument Sans";background:${Cc.night};color:${Cc.day};padding:5pt 9pt;border-radius:3pt}
`;
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Runway to Ring: three proofs</title><style>${css}</style><body>${[...A, ...B, ...Cs].join('\n')}</body></html>`;
writeFileSync(join(outDir, 'proofs.html'), html);
const { browser, page } = await launch();
try {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1152, height: 768, deviceScaleFactor: 1, mobile: false });
  await page.goto(pathToFileURL(join(outDir, 'proofs.html')).href, LOAD_MS);
  await page.evaluate('document.fonts.ready.then(() => true)', LOAD_MS);
  const r = await page.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 }, SHOT_MS);
  writeFileSync(join(outDir, 'proofs.pdf'), Buffer.from(r.data, 'base64'));
} finally { await browser.close(); }
console.log('wrote', join(outDir, 'proofs.pdf'));
