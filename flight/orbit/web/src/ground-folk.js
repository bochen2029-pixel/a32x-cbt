// Who is about, and where: people walking the ways, standing in twos and threes, sitting on the benches; birds going over;
// boats that ply the canal. All of it follows from the plan, from seeds and from the flight's own clock, so the same
// moment has the same people in the same places, and nothing about them is kept. No three.js here; what a person looks like is
// folk-shape.js's, and ground-life.js draws them. MIT.

import { ROUND, WATER_M, along, wrapS } from './ground-plan.js';
import { chance } from './ground-street.js';
import { STATION, stationsNear } from './ground-station.js';
import { phaseAt } from './folk-shape.js';

const TAU = 2 * Math.PI;

// ---- where they are -----------------------------------------------------------------------------

const lengths = new WeakMap();   // a way's metres at each of its points
function metres(p) {
  let L = lengths.get(p);
  if (!L) { L = new Float64Array(p.pts.length); for (let i = 1; i < L.length; i++) L[i] = L[i - 1] + Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]); lengths.set(p, L); }
  return L;
}
// The place u metres along a way: [s, c, the way it runs there]
export function onWay(p, u) {
  const L = metres(p);
  let lo = 0, hi = L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= u) lo = m; else hi = m; }
  const t = Math.min(1, Math.max(0, (u - L[lo]) / (L[hi] - L[lo] || 1))), a = p.pts[lo], b = p.pts[hi];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
}

const BUSY = { quay: 1 / 11, street: 1 / 17, walk: 1 / 52, lane: 1 / 130, trail: 1 / 210 };   // people to a metre of each kind of way (chosen)

// Those on the ways near (s, c), within m, at time t: [{ s, c, turn, pace (m/s; 0 standing), phase, kind, own, scale }]. Each
// goes from end to end of a stretch of their way and back, at a pace of their own.
export function walkers(place, s, c, m, t, most) {
  const out = [];
  for (const p of place.waysNear(s, m)) {
    const L = metres(p), whole = L[L.length - 1], rate = BUSY[p.kind] || 0, id = Math.round(p.pts[0][0] * 7 + p.pts[0][1] * 13);
    if (!rate || whole < 20) continue;
    // stretches of the way, so that a walker is asked after only where they may be near
    const beat = 260, n = Math.max(1, Math.round(whole / beat)), long = whole / n;
    for (let b = 0; b < n; b++) {
      const mid = onWay(p, (b + 0.5) * long);
      if (Math.abs(along(mid[0], s)) > m + long || Math.abs(mid[1] - c) > m + long) continue;
      const count = Math.floor(rate * long + chance(b, id, 1));
      for (let i = 0; i < count; i++) {
        const own = chance(b * 97 + i, id, 2), pace = 0.95 + 0.6 * chance(b * 97 + i, id, 3), start = chance(b * 97 + i, id, 4) * 2 * long;
        const run = (start + pace * t) % (2 * long), back = run > long, u = b * long + (back ? 2 * long - run : run), [ps, pc, turn] = onWay(p, u);
        const side = (chance(b * 97 + i, id, 5) - 0.5) * 2 * (p.half - 0.75) * (p.kind === 'quay' || p.kind === 'street' ? 0.72 : 0.6), x = ps - Math.sin(turn) * side, z = pc + Math.cos(turn) * side;
        if (Math.abs(along(x, s)) > m || Math.abs(z - c) > m) continue;
        if (stationsNear(x, z, -STATION.eaves + 4.4).length) continue;   // a lift's own ground
        const scale = own < 0.1 ? 0.68 : 0.93 + 0.14 * chance(b * 97 + i, id, 6);
        out.push({ s: wrapS(x), c: z, turn: turn + (back ? Math.PI : 0), pace, phase: own * TAU + phaseAt(pace * t, pace, scale), kind: Math.floor(own * 2.999), own, scale });   // a child steps shorter, and oftener
        // one in three walks with another
        if (own > 0.68) { const g = chance(i, id, 7) < 0.5 ? 0.62 : -0.62; out.push({ s: wrapS(x - Math.sin(turn) * g), c: z + Math.cos(turn) * g, turn: turn + (back ? Math.PI : 0), pace, phase: own * 20 + phaseAt(pace * t, pace), kind: Math.floor(((own * 31) % 1) * 2.999), own: (own * 53) % 1, scale: 0.95 + 0.1 * chance(i, id, 8) }); }
        if (out.length >= most) return out;
      }
    }
  }
  return out;
}

// Those who have stopped to talk: twos and threes by the side of a way that is busy, facing one another
export function standers(place, s, c, m, most) {
  const out = [], beat = 46;   // m of way to a place where some may stand
  for (const p of place.waysNear(s, m)) {
    if (!(BUSY[p.kind] > 1 / 60)) continue;
    const L = metres(p), n = Math.floor(L[L.length - 1] / beat), id = Math.round(p.pts[0][0] * 7 + p.pts[0][1] * 13);
    for (let b = 0; b < n; b++) {
      const own = chance(b, id, 21);
      if (own > 0.46) continue;
      const [ps, pc, turn] = onWay(p, (b + 0.15 + 0.7 * chance(b, id, 22)) * beat), side = (chance(b, id, 23) < 0.5 ? -1 : 1) * (p.half - 0.5), x = ps - Math.sin(turn) * side, z = pc + Math.cos(turn) * side;
      if (Math.abs(along(x, s)) > m || Math.abs(z - c) > m || stationsNear(x, z, -STATION.eaves + 4.4).length || place.wetAt(x, z) > -0.8) continue;
      const count = chance(b, id, 24) < 0.4 ? 3 : 2, r = count > 2 ? 0.62 : 0.5, from = chance(b, id, 25) * TAU;
      for (let i = 0; i < count; i++) {
        const a = from + (i * TAU) / count, mine = chance(b * 5 + i, id, 26);
        out.push({ s: wrapS(x + r * Math.cos(a)), c: z + r * Math.sin(a), turn: a + Math.PI + 0.3 * (mine - 0.5), pace: 0, phase: mine * 19, kind: Math.floor(((mine * 7) % 1) * 2.999), own: mine, scale: 0.94 + 0.12 * chance(b * 5 + i, id, 27) });
      }
      if (out.length >= most) return out;
    }
  }
  return out;
}

// Those who stay: some to a bench, facing out from it. benches: furniture()'s
export function sitters(benches) {
  const out = [];
  for (const f of benches) {
    if (f.kind !== 'bench') continue;
    const a = chance(Math.round(f.s * 3), Math.round(f.c * 3), 9);
    for (const [i, x] of [[0, -0.5], [1, 0.42]]) if ((a * (i ? 7.3 : 3.1)) % 1 < 0.34) { const own = (a * (i ? 91 : 47)) % 1; out.push({ s: f.s + x * Math.cos(f.turn) - 0.02 * Math.sin(f.turn), c: f.c + x * Math.sin(f.turn) + 0.02 * Math.cos(f.turn), turn: f.turn + Math.PI / 2, pace: -1, phase: own * 9, kind: Math.floor(own * 1.99), own, scale: 1 }); }
  }
  return out;
}

// Birds, in flocks that wheel about places of their own over the water and the roofs: { s, c, h, turn, bank, phase }
export function birds(s, c, m, t) {
  const out = [];
  for (let j = Math.floor((s - m) / 220); j <= Math.floor((s + m) / 220); j++) {
    const a = chance(j, 1, 70), n = a < 0.25 ? 0 : 5 + Math.floor(a * 16), s0 = j * 220 + 220 * chance(j, 2, 70), c0 = (chance(j, 3, 70) - 0.5) * 560, R = 26 + 40 * chance(j, 4, 70), w = (6.5 + 3 * a) / R, h0 = 9 + 13 * chance(j, 5, 70);
    for (let i = 0; i < n; i++) {
      const lag = chance(j, i, 71) * 1.5, r = R + 9 * (chance(j, i, 72) - 0.5) + 6 * Math.sin(t * 0.23 + i), q = w * t + a * 9 - lag, S = s0 + r * Math.cos(q) * 1.5, C = c0 + r * Math.sin(q);
      if (Math.abs(S - s) > m || Math.abs(C - c) > m) continue;
      out.push({ s: wrapS(S), c: C, h: h0 + 4 * Math.sin(q * 1.7 + i) + 2 * chance(j, i, 73), turn: Math.atan2(Math.cos(q), -1.5 * Math.sin(q)), bank: 0.35, phase: t * (7 + 3 * chance(j, i, 74)) + i * 2.1 });
    }
  }
  return out;
}

// The boats that go up and down the water: one to so many metres of it, down the middle, keeping to the right
export function ferries(place, s, m, t) {
  const out = [], step = 900, n = Math.round(ROUND / step);
  for (let j = 0; j < n; j++) for (const g of [1, -1]) {
    const pace = 1.7 + 0.5 * chance(j, g + 2, 80), S = wrapS(j * step + chance(j, g + 2, 81) * step + g * pace * t);
    if (Math.abs(along(S, s)) > m || !place.riverAt) continue;
    const a = place.riverAt(S), b = place.riverAt(wrapS(S + 6 * g));
    if (a.half < 11 || place.wetAt(S, a.c) < 6) continue;
    const off = g * Math.min(5.5, a.half * 0.36);
    out.push({ s: S, c: a.c + off, h: WATER_M, turn: Math.atan2(b.c - a.c, 6 * g), own: chance(j, g + 2, 82), pace });
  }
  return out;
}
