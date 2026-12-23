// trace.mjs: where something begins and ends, as lines: a yes or no asked at every corner of a grid, and the border between them
// found on the grid's edges by asking again, closer and closer. For coasts under a flight, the night's edge, a shore. MIT.

/** Closed lines round the places where inside(u, v) holds, u over [u0, u1] in nu steps, v over [v0, v1] in nv. Off the grid is outside. */
export function trace(inside, { u: [u0, u1, nu], v: [v0, v1, nv], close = 8 }) {
  const du = (u1 - u0) / nu, dv = (v1 - v0) / nv, on = new Uint8Array((nu + 3) * (nv + 3)), id = (i, j) => (i + 1) * (nv + 3) + j + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) on[id(i, j)] = inside(u0 + i * du, v0 + j * dv) ? 1 : 0;
  const at = (i, j) => [Math.min(u1, Math.max(u0, u0 + i * du)), Math.min(v1, Math.max(v0, v0 + j * dv))], next = new Map(), key = (p) => `${Math.round(p[0] / du * 512)},${Math.round(p[1] / dv * 512)}`;
  const cross = (a, b) => {   // a is in, b is out
    let p = at(...a), q = at(...b); if (!(b[0] >= 0 && b[0] <= nu && b[1] >= 0 && b[1] <= nv)) return p;
    for (let k = 0; k < close; k++) { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (inside(...m)) p = m; else q = m; }
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  };
  const memo = new Map(), once = (a, b) => { const k = `${a},${b}`; if (!memo.has(k)) memo.set(k, cross(a, b)); return memo.get(k); };
  for (let i = -1; i <= nu; i++) for (let j = -1; j <= nv; j++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = c.map((q) => on[id(...q)]), sum = v[0] + v[1] + v[2] + v[3];
    if (sum === 0 || sum === 4) continue;
    const outs = [], ins = [];   // the border keeps what is inside on its left: it leaves by an edge that goes from in to out, and comes by one that goes from out to in
    for (let e = 0; e < 4; e++) { const a = c[e], b = c[(e + 1) % 4], va = v[e], vb = v[(e + 1) % 4]; if (va && !vb) outs.push([e, once(a, b)]); if (!va && vb) ins.push([e, once(b, a)]); }
    for (const [e, p] of outs) { const [, q] = ins.length === 1 ? ins[0] : ins.reduce((x, y) => (((y[0] - e + 4) % 4) < ((x[0] - e + 4) % 4) ? y : x)); const k = key(p); if (!next.has(k)) next.set(k, []); next.get(k).push([p, q]); }
  }
  const loops = [];
  for (const k of [...next.keys()]) while (next.get(k)?.length) {
    let [a, b] = next.get(k).pop(); const l = [a];
    for (let guard = 0; guard < 1e6; guard++) { l.push(b); const more = next.get(key(b)); if (!more?.length) break; [a, b] = more.pop(); }
    if (l.length > 3) loops.push(l);
  }
  return loops;
}
/** How much a closed line holds, signed. */
export const holdsIn = (l) => { let s = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
