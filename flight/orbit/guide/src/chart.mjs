// chart.mjs: axes and curves for the manual's graphs, one way for all of them: a hairline along the bottom, numbers
// under it and at the left, no box, no grid but what a reader needs to follow a value across. MIT.

import { C, dot, fill, line, n, stroke, text } from './pen.mjs';

/** A graph's frame: x from x0 to x1 over [a, b], y from y0 (bottom) to y1 (top) over [c, d]. */
export function frame({ x: [a, b], y: [c, d], at: [x0, y1, x1, y0], logy = false, logx = false }) {
  const lx = (v) => (logx ? Math.log(v) : v), ly = (v) => (logy ? Math.log(v) : v);
  const X = (v) => x0 + ((lx(v) - lx(a)) / (lx(b) - lx(a))) * (x1 - x0), Y = (v) => y0 - ((ly(v) - ly(c)) / (ly(d) - ly(c))) * (y0 - y1);
  return { X, Y, x0, x1, y0, y1, pt: (p) => [X(p[0]), Y(p[1])] };
}
export function axisX(f, ticks, { name, fmt = String, size = 8, c = C.soft, len = 4, dy = 13, minor = [], nameAt, base = true } = {}) {
  return (base ? stroke(line([[f.x0, f.y0], [f.x1, f.y0]]), { w: 0.45, c, o: 0.75 }) : '')
    + minor.map((v) => stroke(line([[f.X(v), f.y0], [f.X(v), f.y0 + len * 0.55]]), { w: 0.35, c })).join('')
    + ticks.map((v) => stroke(line([[f.X(v), f.y0], [f.X(v), f.y0 + len]]), { w: 0.45, c }) + text(f.X(v), f.y0 + dy, fmt(v), { size, face: 'mono', c, anchor: 'middle' })).join('')
    + (name ? text(nameAt ?? (f.x0 + f.x1) / 2, f.y0 + dy + 12, name, { size: size + 0.6, c, anchor: 'middle' }) : '');
}
export function axisY(f, ticks, { name, fmt = String, size = 8, c = C.soft, rule = 0.16, side = 'left', nameUp = 12, labels = true } = {}) {
  const at = side === 'left' ? f.x0 - 6 : f.x1 + 6, anchor = side === 'left' ? 'end' : 'start';
  return ticks.map((v) => (rule && f.Y(v) < f.y0 - 0.5 ? stroke(line([[f.x0, f.Y(v)], [f.x1, f.Y(v)]]), { w: 0.35, c, o: rule }) : '') + (labels ? text(at, f.Y(v) + size * 0.34, fmt(v), { size, face: 'mono', c, anchor }) : '')).join('')
    + (name ? text(side === 'left' ? f.x0 - 6 : f.x1 + 6, f.y1 - nameUp, name, { size: size + 0.6, c, anchor }) : '');
}
/** A limit: a dashed line across, with its name and number at its end. */
export const limit = (pts, label, { c = C.soft, at, anchor = 'start', size = 8.4, dx = 0, dy = -4 } = {}) => {
  const p = at ?? pts[0];
  return stroke(line(pts), { w: 0.7, c, dash: '5 3.2', o: 0.9 }) + text(p[0] + dx, p[1] + dy, label, { size, c, anchor });
};
/** The place on a curve a page talks about: a dot with the page's colour kept off it, and its words. */
export const mark = (x, y, name, sub, { dx = 8, dy = -8, anchor = 'start', c = C.ink, r = 2.3, size = 9.2, subSize = 8.2, lead = 11, bg = C.night, stem } = {}) =>
  (stem ? stroke(line([[x, y], [x + stem[0], y + stem[1]]]), { w: 0.35, c: C.soft, o: 0.8 }) : '') + dot(x, y, r + 1.6, bg) + dot(x, y, r, c)
  + text(x + (stem?.[0] ?? 0) + dx, y + (stem?.[1] ?? 0) + dy, name, { size, c: C.ink, anchor })
  + (sub ? [].concat(sub).map((s, i) => text(x + (stem?.[0] ?? 0) + dx, y + (stem?.[1] ?? 0) + dy + (i + 1) * lead, s, { size: subSize, face: 'mono', c: C.soft, anchor })).join('') : '');
export const under = (pts, y0, { c = C.path, o = 0.1 } = {}) => fill(line([[pts[0][0], y0], ...pts, [pts[pts.length - 1][0], y0]], true), { c, o });

/** A curve thinned to the points a page can show: Ramer, Douglas and Peucker, to a tolerance in points. */
export function thin(pts, tol = 0.12) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length), stack = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay);
    let far = -1, best = tol;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i], d = L > 1e-9 ? Math.abs((by - ay) * x - (bx - ax) * y + bx * ay - by * ax) / L : Math.hypot(x - ax, y - ay);
      if (d > best) { best = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
export { n };
