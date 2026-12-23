// country.mjs: the open Ring's floor as a map. The land is the page's own plan (web/src/ring-land.js: what lies where, as plain
// numbers); here it is surveyed, its shores and woods found as lines, its streets, fields and houses taken as they are, and all
// of it laid down through whatever projection a page asks for: unrolled, or bent back into the wheel. By night, because that is
// how this book is read: the towns are lit. MIT.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { orbit } from './flight.mjs';
import { thin } from './chart.mjs';
import { C, el, fill, line, n, stroke } from './pen.mjs';

const FILE = join(orbit, 'web', 'src', 'ring-land.js'), STEP = 10;

/** The land, surveyed: null in a build that has no such plan. out: where the survey is kept between builds. */
export async function country({ out } = {}) {
  if (!existsSync(FILE)) return null;
  const G = await import(pathToFileURL(FILE).href), src = readFileSync(FILE, 'utf8'), mark = createHash('sha256').update(src).update(readFileSync(new URL(import.meta.url))).digest('hex').slice(0, 16), kept = out && join(out, 'country.json');
  let S = kept && existsSync(kept) ? JSON.parse(readFileSync(kept, 'utf8')) : null;
  if (!S || S.mark !== mark) { S = { mark, ...survey(G) }; if (kept) writeFileSync(kept, JSON.stringify(S)); }
  // the villages' names, which the plan keeps to itself: read from its list
  const villages = new Map(); for (const m of src.slice(src.indexOf('const VILLAGES = ['), src.indexOf('];', src.indexOf('const VILLAGES = ['))).matchAll(/name: '([^']+)', pts: (\[\[.*?\]\])/g)) { const p = JSON.parse(m[2]), near = [...villages.keys()].find((q) => q.name === m[1] && Math.abs(villages.get(q)[0][0] - p[0][0]) < 900) ?? { name: m[1] }; villages.set(near, [...(villages.get(near) ?? []), ...p]); }
  return { G, L: G.land(), shores: S.shores, woods: S.woods, villages: [...villages].map(([{ name }, p]) => ({ name, s: p.reduce((a, q) => a + q[0], 0) / p.length, c: p.reduce((a, q) => a + q[1], 0) / p.length, top: Math.min(...p.map((q) => q[1])), foot: Math.max(...p.map((q) => q[1])) })) };
}

// The floor walked over in steps of ten metres: where the water's edge and the woods' edges run, as closed lines in (s, c). A wood
// that meets a wall meets it at the wall: just past it the field is barely under nought.
function survey(G) {
  const nS = Math.round(G.ROUND / STEP), ds = G.ROUND / nS, cs = []; for (let c = -G.LAND - STEP; c <= G.LAND + STEP; c += STEP) cs.push(c);
  const col = new G.Column(), W = [], T = [];
  for (let i = 0; i < nS; i++) {
    col.set(i * ds); const w = [], t = [];
    for (const c of cs) { const inside = Math.abs(c) < G.LAND, water = inside ? col.water(c) : -40; w.push(Math.max(-40, Math.min(40, water))); const v = inside && water < 0 ? col.wooded(c) : -0.004; t.push(inside && col.ground(c, water) === G.KIND.wood ? Math.max(0.004, v) : Math.min(-0.004, v)); }
    W.push(w); T.push(t);
  }
  return { shores: edges(W, cs, ds, 1.2), woods: edges(T, cs, ds, 2.5) };
}
// Where a field over the floor passes nought, as closed lines, the seam at spoke 0 cut straight.
function edges(F, cs, ds, tol) {
  const nS = F.length, at = (i, j) => (i < 0 || i > nS ? -1 : F[i % nS][j]), segs = new Map(), key = (p) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`, add = (a, b) => { const k = key(a); if (!segs.has(k)) segs.set(k, []); segs.get(k).push([a, b]); };
  for (let i = -1; i <= nS; i++) for (let j = 0; j + 1 < cs.length; j++) {
    const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], p = [[i * ds, cs[j]], [(i + 1) * ds, cs[j]], [(i + 1) * ds, cs[j + 1]], [i * ds, cs[j + 1]]], code = v.reduce((a, q, m) => a + (q > 0 ? 1 << m : 0), 0);
    if (code === 0 || code === 15) continue;
    const X = (a, b) => { const t = v[a] / (v[a] - v[b]); return [p[a][0] + (p[b][0] - p[a][0]) * t, p[a][1] + (p[b][1] - p[a][1]) * t]; };
    // inside on the left all the way round
    const E = [[0, 1], [1, 2], [2, 3], [3, 0]], cut = E.map(([a, b]) => ((v[a] > 0) !== (v[b] > 0) ? X(a, b) : null)), outs = [], ins = [];
    E.forEach(([a, b], m) => { if (cut[m]) (v[a] > 0 ? outs : ins).push(m); });
    outs.forEach((m) => { const to = ins.length === 1 ? ins[0] : ins.reduce((a, b) => (((b - m + 4) % 4) < ((a - m + 4) % 4) ? b : a)); add(cut[m], cut[to]); });
  }
  const loops = [];
  for (const k of [...segs.keys()]) while (segs.get(k)?.length) {
    const l = []; let [a, b] = segs.get(k).pop(); l.push(a);
    for (let guard = 0; guard < 1e6; guard++) { l.push(b); const nx = segs.get(key(b)); if (!nx?.length) break; [a, b] = nx.pop(); if (key(b) === key(l[0])) break; }
    if (l.length > 5) loops.push(thin([...l, l[0]], tol).map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]));
  }
  return loops;
}

const TINT = { wheat: ['#d8bf6a', 0.2], barley: ['#cdb878', 0.16], green: ['#7fb06e', 0.2], ploughed: ['#9a7f60', 0.2], rape: ['#e0cf55', 0.24], lavender: ['#9c8be0', 0.3], pasture: ['#6f9c72', 0.13], orchard: ['#5f9466', 0.24], vines: ['#86a45c', 0.2], flowers: ['#d987b0', 0.36] };
const FLOWERS = ['#d987b0', '#e0a35c', '#9c8be0', '#e0cf55', '#d9705f', '#e6e2ee', '#b06fd0'];

/** The land from s0 to s1 (metres round from spoke 0) through T(s, c) -> [x, y]. k: points a metre there; every: a point at least
    this often along a line, metres, for a projection that bends. */
export function chart(A, T, { s0 = 0, s1 = A.G.ROUND, k, bend = 0, houses = true, edge: E9 = A.G.EDGE } = {}) {
  const { G, L } = A, R = G.ROUND, out = [], hit = (a, b) => b >= s0 - 40 && a <= s1 + 40;
  const wayTo = (p, close) => {   // [s, c] places as a path; steps cut finer where the projection bends; turned to lie in this stretch
    let q = p; if (bend) { q = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], m = Math.ceil(Math.abs(b[0] - a[0]) / bend); for (let j = 1; j <= m; j++) q.push([a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m]); if (!m) q.push(b); } }
    return line(q.map(([s, c]) => T(s, c)), close);
  };
  // a thing's places brought to the turn of the wheel this stretch is in
  const here = (p) => { const m = p.reduce((a, q) => a + q[0], 0) / p.length, mid = (s0 + s1) / 2, t = Math.round((mid - m) / R) * R; return t ? p.map(([s, c]) => [s + t, c]) : p; };
  const take = (list, close) => list.map((p) => here(p)).filter((p) => { const s = p.map((q) => q[0]); return hit(Math.min(...s), Math.max(...s)); }).map((p) => wayTo(p, close)).join('');
  const edge = (c) => { const p = []; for (let s = s0; s <= s1; s += 40) p.push([s, c]); p.push([s1, c]); return p; };
  out.push(fill(wayTo([...edge(-E9), ...edge(E9).reverse()], true), { c: '#0c1712' }), fill(wayTo([...edge(-G.LAND), ...edge(G.LAND).reverse()], true), { c: '#122219' }));
  out.push(fill(take(A.woods, true), { c: '#2c5a40', o: 0.62, rule: 'evenodd' }));
  // the fields, square to the water however it winds
  const crops = {};
  for (const p of L.parcels) { const [q] = [here([[p.s0, 0], [p.s1, 0]])], a = q[0][0], b = q[1][0]; if (!hit(a, b)) continue; const e = (v, r) => { const o = []; for (let j = 0; j <= 5; j++) { const s = p.s0 + ((p.s1 - p.s0) * (r ? 5 - j : j)) / 5, lo = Math.abs(L.walkAt(s, p.side)) + 8; o.push([s + a - p.s0, p.side * (lo + v * (G.WALL_LANE - 8 - lo))]); } return o; }; const key2 = p.crop === 'flowers' ? `flowers ${Math.floor(p.seed * FLOWERS.length)}` : p.crop; crops[key2] = (crops[key2] ?? '') + wayTo([...e(p.v0), ...e(p.v1, true)], true); }
  for (const [name, d] of Object.entries(crops)) { const [crop, i] = name.split(' '), [c, o] = TINT[crop] ?? ['#7fb06e', 0.15]; out.push(fill(d, { c: i ? FLOWERS[i] : c, o }), stroke(d, { w: 0.22, c: '#9fc3a2', o: 0.4 })); }
  // the water, and its shore a lighter line
  const water = take(A.shores, true); out.push(fill(water, { c: '#1d4c72', o: 0.95, rule: 'evenodd' }), stroke(water, { w: 0.35, c: '#8fc6ea', o: 0.8 }));
  const ways = (kinds) => take(L.paths.filter((p) => kinds.includes(p.kind)).map((p) => p.pts));
  out.push(stroke(ways(['trail']), { w: 0.2, c: '#a9c0b2', o: 0.5, dash: '1 0.9' }), stroke(ways(['lane', 'walk', 'tram']), { w: 0.22, c: '#c3d0c8', o: 0.55 }), stroke(ways(['street', 'quay']), { w: 0.3, c: '#e2c79a', o: 0.6 }));
  out.push(stroke(take(L.bridges.map((b) => [[b.s0, b.c0], [b.s1, b.c1]])), { w: Math.max(0.5, 5 * k), c: '#efe6d6', o: 0.9, cap: 'butt' }));
  // the flight deck: nothing but itself
  const deck = here([[G.DECK_S0, 0], [G.DECK_S1, 0]]); if (hit(deck[0][0], deck[1][0])) { const a = deck[0][0], b = deck[1][0], side = (c, r) => { const p = []; for (let j = 0; j <= 30; j++) p.push([a + ((b - a) * (r ? 30 - j : j)) / 30, c]); return p; }; out.push(fill(wayTo([...side(-E9), ...side(E9, true)], true), { c: '#23262c' }), stroke(wayTo([...side(-E9), ...side(E9, true)], true), { w: 0.5, c: C.ink, o: 0.8 }), stroke(wayTo(side(0)), { w: 0.4, c: C.ink, o: 0.6, dash: '3 2.4' })); for (const d of [-400, 0, 400]) { const [x, y] = T((a + b) / 2 + d, 0); out.push(el('circle', { cx: x, cy: y, r: Math.max(1.3, 25 * k), fill: '#10141a', stroke: C.ink, 'stroke-width': 0.6 })); } }
  // whatever is lit
  if (houses) { const box = (h) => { const q = here([[h.s, h.c]])[0], a = h.l / 2, b = h.w / 2, co = Math.cos(h.a), si = Math.sin(h.a); return [[a, b], [-a, b], [-a, -b], [a, -b]].map(([x, y]) => [q[0] + x * co - y * si, q[1] + x * si + y * co]); }; const lit = L.houses.map(box).filter((p) => hit(p[0][0], p[0][0])).map((p) => line(p.map(([s, c]) => T(s, c)), true)).join(''); out.push(stroke(lit, { w: 1.6, c: C.ring, o: 0.1 }), fill(lit, { c: '#ffc981', o: 0.95 })); }
  for (const h of L.civic) { const q = here([[h.s, h.c]])[0]; if (!hit(q[0], q[0]) || h.type === 'mast') continue; const [x, y] = T(q[0], q[1]); out.push(h.r ? el('circle', { cx: x, cy: y, r: Math.max(0.8, h.r * k), fill: '#fff2dc' }) : fill(line([[h.l / 2, h.w / 2], [-h.l / 2, h.w / 2], [-h.l / 2, -h.w / 2], [h.l / 2, -h.w / 2]].map(([a, b]) => T(q[0] + a, q[1] + b)), true), { c: '#dff0ff', o: 0.8 })); }
  // the rim walls' feet, and the walls
  for (const s of [-1, 1]) out.push(stroke(wayTo(edge(s * G.LAND)), { w: 0.25, c: '#a9c0b2', o: 0.6 }), stroke(wayTo(edge(s * E9)), { w: 0.8, c: C.ring, o: 0.9 }));
  return out.join('');
}
