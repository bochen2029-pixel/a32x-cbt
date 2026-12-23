// ribbon.mjs: the strip of the Earth a flight passes over, unrolled along its track as a road map unrolls a road: the clock along
// it, the track down its middle, the land to its left above and to its right below. The coasts are the page's own (geo.mjs), the
// night is where the Sun is down at that minute by the core's own Sun, and the towns are lit in it (web/data/places.js). MIT.

import { PLACES, SCALE, STEPS } from '../../web/data/places.js';
import { siteAxes } from '../../web/src/frames.js';
import { START } from './flight.mjs';
import { thin } from './chart.mjs';
import { lay, remember, survey } from './relief.mjs';
import { D, RE, add, cross, dot, scale, sub, unit } from './geo.mjs';
import { C, el, fill, line, n, stroke } from './pen.mjs';
import { trace } from './trace.mjs';

const site = siteAxes(START.lat, START.lon), ecef = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];
/** Toward the Sun at a moment of a flight, in the Earth's own axes. */
export const sunOf = (m) => unit(add(add(scale(site.east, m.sunE), scale(site.north, m.sunN)), scale(site.up, m.sunU)));
const lerp = (a, b, t) => a + (b - a) * t;
let towns = null;
/** The towns: [unit vector, how many live there]. */
export function townsOf() {
  if (towns) return towns;
  const b = Buffer.from(PLACES.points, 'base64'), p = Buffer.from(PLACES.pops, 'base64'), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return (towns = Array.from({ length: PLACES.count }, (_, i) => [ecef(v.getInt16(4 * i + 2, true) / SCALE, v.getInt16(4 * i, true) / SCALE), 10 ** (p[i] / STEPS)]));
}

/** T: the flight's moments, in order; t0, t1: the clock's ends; half: metres to each side. Everything in (seconds, metres left). */
export function strip(T, { t0, t1, half = 700e3, every = 10, smooth = 150 }) {
  const at = (t) => { const c = Math.min(T[T.length - 1].t, Math.max(T[0].t, t)); let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m].t <= c) lo = m; else hi = m; } return [T[lo], T[hi], T[hi].t > T[lo].t ? (c - T[lo].t) / (T[hi].t - T[lo].t) : 0]; };
  const place = (t) => { const [a, b, k] = at(t); return unit(add(scale(ecef(a.lat, a.lon), 1 - k), scale(ecef(b.lat, b.lon), k))); };
  // on the ground at either end the way is the way it went, or came, over the first and the last minutes of the flight
  const way = (t) => { const p = place(t); let a = Math.max(T[0].t, t - smooth), b = Math.min(T[T.length - 1].t, t + smooth); if (b - T[0].t < 300) b = T[0].t + 300; if (T[T.length - 1].t - a < 900) a = T[T.length - 1].t - 900; const d = sub(place(b), place(a)); return unit(sub(d, scale(p, dot(d, p)))); };
  const N = Math.ceil((t1 - t0) / every), P = [], L = [], S = [];
  for (let i = 0; i <= N; i++) { const t = t0 + i * every, p = place(t), f = way(t), [a, b, k] = at(t); P.push(p); L.push(cross(p, f)); S.push(unit(add(scale(sunOf(a), 1 - k), scale(sunOf(b), k)))); }
  const mixed = (A, t) => { const x = Math.min(N, Math.max(0, (t - t0) / every)), i = Math.min(N - 1, Math.floor(x)), k = x - i; return [0, 1, 2].map((q) => lerp(A[i][q], A[i + 1][q], k)); };
  const spot = (t, c) => unit(add(scale(unit(mixed(P, t)), Math.cos(c / RE)), scale(unit(mixed(L, t)), Math.sin(c / RE)))), ll = (q) => [Math.asin(q[2]) / D, Math.atan2(q[1], q[0]) / D];
  const high = (t, c) => Math.asin(Math.max(-1, Math.min(1, dot(spot(t, c), unit(mixed(S, t)))))) / D;   // the Sun's height there and then, degrees
  const from = [t0, t1, half, every, smooth, T.length, T[0].lat, T[0].lon, T[T.length - 1].t, T[Math.floor(T.length / 2)].lat, T[Math.floor(T.length / 2)].lon];
  const land = remember('ribbon', from, () => survey((t, c) => ll(spot(t, c)), [t0, t1, Math.round((t1 - t0) / 8)], [-half, half, 90], { round: 10 }));
  const dark = Array.from({ length: 16 }, (_, i) => 1.5 - i * 1.15).map((e) => trace((t, c) => high(t, c) < e, { u: [t0, t1, Math.round((t1 - t0) / 60)], v: [-half, half, 14] }));
  // the towns: each where the flight passes it, once a pass
  const lit = [];
  for (const [q, people] of townsOf()) {
    let was = -2, best = null; const put = () => { if (best && best.d > Math.cos(half / RE)) { const i = Math.min(N - 1, Math.max(1, best.i)), c = Math.asin(dot(q, L[i])) * RE, on = dot(sub(q, P[i]), sub(P[i + 1], P[i - 1])) / Math.max(1e-12, dot(sub(P[i + 1], P[i - 1]), sub(P[i + 1], P[i - 1]))); if (Math.abs(c) < half && Math.abs(on) < 1) lit.push([t0 + (i + on * 2) * every, c, people]); } best = null; };
    for (let i = 0; i <= N; i += 1) { const d = dot(q, P[i]); if (d < 0.985) { if (best) put(); continue; } if (!best || d > best.d) best = { d, i }; was = i; }
    if (best) put();
  }
  return { land, dark, lit: lit.map(([t, c, p]) => [t, c, p, high(t, c)]), high, spot, ll };
}

/** The strip drawn: X the clock's place across, mid the track's height on the page, k points a metre to either side. */
export function ribbon(R, { X, mid, half, k, id, x0, x1 }) {
  const Y = (c) => mid - c * k, top = Y(half), low = Y(-half), out = [], way = (loops, tol = 0.12) => loops.map((l) => thin(l.map(([t, c]) => [X(t), Y(c)]), tol)).filter((l) => l.length > 3).map((l) => line(l, true)).join('');
  out.push(`<defs><linearGradient id="sea-${id}" x1="0" y1="${n(top)}" x2="0" y2="${n(low)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#123350"/><stop offset=".5" stop-color="#1b4a70"/><stop offset="1" stop-color="#123350"/></linearGradient></defs>`);
  out.push(el('rect', { x: x0, y: top, width: x1 - x0, height: low - top, fill: `url(#sea-${id})` }));
  out.push(lay(R.land, (t, c) => [X(t), Y(c)]));
  for (const d of R.dark) out.push(fill(way(d, 0.3), { c: '#02050b', o: 0.1, rule: 'evenodd' }));
  // a town by night, as large as the light of so many people
  const by = [[2e4, 0.42, 0.55], [2e5, 0.7, 0.75], [1.5e6, 1.1, 0.9], [1e9, 1.7, 1]]; let was = 0;
  for (const [most, r, o] of by) { const p = R.lit.filter((q) => q[2] >= was && q[2] < most && q[3] < -2 && X(q[0]) > x0 && X(q[0]) < x1); was = most; if (p.length) out.push(stroke(p.map((q) => `M${n(X(q[0]), 1)} ${n(Y(q[1]), 1)}h0`).join(''), { w: r * 2.6, c: C.ring, o: o * 0.16 }), stroke(p.map((q) => `M${n(X(q[0]), 1)} ${n(Y(q[1]), 1)}h0`).join(''), { w: r, c: '#ffd9a0', o })); }
  return out.join('');
}
