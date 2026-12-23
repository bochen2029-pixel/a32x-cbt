// pen.mjs: the one pen the manual is drawn with. Everything in points, y down, as SVG text: hairlines, lines that
// glow, letters, dimensions, leaders. A glow is the same line stroked again wider and fainter, never a blur: a
// blur would be turned into pixels on its way into the PDF, and these pages are meant to be zoomed into. MIT.

export const C = {
  night: '#06080c', ink: '#eef2f6', soft: '#c3ced8', faint: '#9aa8b5', dark: '#3a4550',
  path: '#7cc7ff',    // where the craft goes: the HUD's velocity (web/index.html, --vector)
  ring: '#ffb35c',    // the Ring, as the HUD marks it (--target)
  guide: '#ff6ad5',   // what the guidance asks: the flight director's (fd-view.js)
  go: '#6fe08a',      // inside the limits (dock-hud.js, deck-hud.js)
  alarm: '#ff6b5e',   // past them (--alarm)
  symbol: '#ffd23f',  // the aircraft's own symbol, and the pads' numbers (fd-view.js, deck-view.js)
};
export const W = { hair: 0.35, thin: 0.5, line: 0.8, edge: 1.1, path: 1.6 };

export const n = (v, d = 2) => { const s = Number(v.toFixed(d)); return Object.is(s, -0) ? '0' : String(s); };
export const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => ` ${k}="${typeof v === 'number' ? n(v, 3) : esc(v)}"`).join('');

export const el = (tag, o = {}, inner = '') => `<${tag}${attrs(o)}${inner === '' ? '/>' : `>${inner}</${tag}>`}`;
export const g = (o, ...inner) => el('g', o, inner.flat(9).join('') || ' ');
export const at = (x, y, ...inner) => g({ transform: `translate(${n(x)} ${n(y)})` }, ...inner);

/** Points as a path; closed if asked. */
export function line(pts, close = false, d = 2) {
  if (!pts.length) return '';
  let s = `M${n(pts[0][0], d)} ${n(pts[0][1], d)}`;
  for (let i = 1; i < pts.length; i++) s += `L${n(pts[i][0], d)} ${n(pts[i][1], d)}`;
  return close ? `${s}Z` : s;
}
/** A smooth path through points: Catmull and Rom's, as cubic Beziers. For curves known at enough places. */
export function curve(pts, close = false, d = 2) {
  if (pts.length < 3) return line(pts, close, d);
  const p = (i) => (close ? pts[(i + pts.length) % pts.length] : pts[Math.min(pts.length - 1, Math.max(0, i))]);
  let s = `M${n(pts[0][0], d)} ${n(pts[0][1], d)}`;
  for (let i = 0; i < pts.length - (close ? 0 : 1); i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    s += `C${n(b[0] + (c[0] - a[0]) / 6, d)} ${n(b[1] + (c[1] - a[1]) / 6, d)} ${n(c[0] - (e[0] - b[0]) / 6, d)} ${n(c[1] - (e[1] - b[1]) / 6, d)} ${n(c[0], d)} ${n(c[1], d)}`;
  }
  return close ? `${s}Z` : s;
}
/** An arc of a circle from angle a0 to a1, rad, measured from up, clockwise. */
export function arc(cx, cy, r, a0, a1) {
  const P = (a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)], [x0, y0] = P(a0), sweep = a1 > a0 ? 1 : 0;
  const full = Math.abs(a1 - a0) >= 2 * Math.PI - 1e-9;
  if (full) { const [xm, ym] = P(a0 + Math.PI); return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 1 1 ${n(xm)} ${n(ym)}A${n(r)} ${n(r)} 0 1 1 ${n(x0)} ${n(y0)}Z`; }
  const [x1, y1] = P(a1);
  return `M${n(x0)} ${n(y0)}A${n(r)} ${n(r)} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${sweep} ${n(x1)} ${n(y1)}`;
}
export const polar = (cx, cy, r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];

/** A stroke. w: its weight, c: its colour, o: how opaque, dash: 'on off'. */
export const stroke = (d, { w = W.thin, c = C.ink, o = 1, dash, cap = 'round', join = 'round', fill = 'none' } = {}) =>
  el('path', { d, fill, stroke: c, 'stroke-width': w, 'stroke-opacity': o === 1 ? undefined : o, 'stroke-dasharray': dash, 'stroke-linecap': dash ? 'butt' : cap, 'stroke-linejoin': join });
export const fill = (d, { c = C.ink, o = 1, rule } = {}) => el('path', { d, fill: c, 'fill-opacity': o === 1 ? undefined : o, 'fill-rule': rule });

/** A line that gives light: the line, and itself again wider and fainter. reach: how far the light carries, points. */
export function glow(d, { w = W.path, c = C.path, reach = 9, light = 1, core = '#ffffff', o = 1 } = {}) {
  const rings = [[reach * 2, 0.035], [reach * 1.35, 0.05], [reach * 0.8, 0.075], [reach * 0.42, 0.13]];
  return rings.map(([dw, a]) => stroke(d, { w: w + dw, c, o: a * light })).join('') + stroke(d, { w, c, o }) + (core ? stroke(d, { w: w * 0.38, c: core, o: 0.75 * light }) : '');
}
/** A point of light. */
export const spark = (x, y, { r = 2.2, c = C.ink, reach = 9, light = 1 } = {}) =>
  [[reach, 0.05], [reach * 0.62, 0.08], [reach * 0.36, 0.16]].map(([dr, a]) => el('circle', { cx: x, cy: y, r: r + dr, fill: c, 'fill-opacity': a * light })).join('') + el('circle', { cx: x, cy: y, r, fill: c });
export const dot = (x, y, r = 1.6, c = C.ink, o = 1) => el('circle', { cx: x, cy: y, r, fill: c, 'fill-opacity': o === 1 ? undefined : o });
export const ringAt = (x, y, r, { w = W.thin, c = C.ink, o = 1, bg } = {}) => el('circle', { cx: x, cy: y, r, fill: bg ?? 'none', stroke: c, 'stroke-width': w, 'stroke-opacity': o });

/** Letters. face: 'text' | 'label' | 'title' | 'mono'; the faces are manual.css's. */
export const text = (x, y, str, { size = 8, face = 'label', c = C.soft, anchor = 'start', weight, track, o, rotate, italic } = {}) =>
  el('text', { x, y, class: `f-${face}`, 'font-size': size, fill: c, 'fill-opacity': o, 'text-anchor': anchor === 'start' ? undefined : anchor, 'font-weight': weight, 'letter-spacing': track, 'font-style': italic ? 'italic' : undefined, transform: rotate ? `rotate(${n(rotate)} ${n(x)} ${n(y)})` : undefined }, esc(str));
/** Lines of letters, one under another. */
export const lines = (x, y, rows, o = {}) => rows.map((r, i) => text(x, y + i * (o.lead ?? (o.size ?? 8) * 1.32), r, o)).join('');

/** A dimension: a line between two points with a tick at each end, and what it measures. off: the label's side. */
export function dim([x0, y0], [x1, y1], label, { c = C.soft, size = 8, tick = 3.2, gap = 4, side = 1, w = W.hair, face = 'mono', along = true, o = 1 } = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  const t = (x, y) => line([[x - nx * tick, y - ny * tick], [x + nx * tick, y + ny * tick]]);
  const mx = (x0 + x1) / 2 + nx * gap * side, my = (y0 + y1) / 2 + ny * gap * side;
  let ang = (Math.atan2(uy, ux) * 180) / Math.PI;
  if (ang > 90 || ang <= -90) ang += 180;
  const down = side * (Math.abs(ang) > 90 ? -1 : 1) > 0;
  const lbl = label === '' ? '' : along
    ? text(mx, my, label, { size, face, c, anchor: 'middle', rotate: ang || undefined }).replace('<text', `<text dy="${n(down === (Math.abs((Math.atan2(uy, ux) * 180) / Math.PI) <= 90) ? size * 0.72 : 0)}"`)
    : text(mx + (side * Math.sign(nx || 1) > 0 ? 1.5 : -1.5), my + size * 0.35, label, { size, face, c, anchor: side * Math.sign(nx || 1) > 0 ? 'start' : 'end' });
  return stroke(line([[x0, y0], [x1, y1]]) + t(x0, y0) + t(x1, y1), { w, c, o }) + lbl;
}
/** A leader: from the thing (a dot on it) by way of an elbow to its name. */
export function leader(pts, label, { c = C.soft, size = 8, w = W.hair, sub, r = 1.2, face = 'label', anchor, lead, subc = C.faint, gap = 4 } = {}) {
  const [x, y] = pts[pts.length - 1], [px] = pts[pts.length - 2], right = x >= px;
  const an = anchor ?? (right ? 'start' : 'end'), tx = x + (right ? gap : -gap);
  const rows = [].concat(label);
  return stroke(line(pts), { w, c, o: 0.8 }) + dot(pts[0][0], pts[0][1], r, c)
    + rows.map((row, i) => text(tx, y + size * 0.34 + i * (lead ?? size * 1.25), row, { size, face, c: C.ink, anchor: an })).join('')
    + (sub ? [].concat(sub).map((row, i) => text(tx, y + size * 0.34 + (rows.length + i) * (lead ?? size * 1.25), row, { size: size * 0.94, face, c: subc, anchor: an })).join('') : '');
}

/** A key, as it is on the desk: its letter, and what it does under it. */
export function cap(x, y, w, h, letter, does = '', { c = C.ink, tint, lit = 0.1, size = 10.5, small = 7.8, o = 1, r = 3.6 } = {}) {
  const rows = [].concat(does).filter(Boolean);
  return g({ opacity: o === 1 ? undefined : o },
    el('rect', { x, y, width: w, height: h, rx: r, fill: tint ?? c, 'fill-opacity': tint ? lit * 1.6 : lit * 0.55, stroke: tint ?? c, 'stroke-width': 0.6, 'stroke-opacity': 0.85 }),
    text(x + 5.5, y + size + 1.2, letter, { size, face: 'mono', c: '#fff' }),
    rows.map((t, i) => text(x + 5.5, y + h - 5.4 - (rows.length - 1 - i) * small * 1.13, t, { size: small, c: tint ? '#fff' : C.soft })));
}
/** The same key small, its letter in the middle: in a drawing, as <kbd> is in words. */
export const keycap = (cx, cy, letter, { h = 18, c = C.ink, w = Math.max(h, letter.length * 5.6 + 9), size = 9.4, lit = 0.1 } = {}) =>
  el('rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: Math.min(5, h * 0.17), fill: '#0b1016' }) + el('rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: Math.min(5, h * 0.17), fill: c, 'fill-opacity': c === C.ink ? 0.06 : lit * 1.6, stroke: c, 'stroke-width': 0.6, 'stroke-opacity': 0.9 }) + text(cx, cy + size * 0.355, letter, { size, face: 'mono', c: '#fff', anchor: 'middle' });
/** A gradient, for a page's <defs>. stops: [offset, colour, opacity]. */
export const linear = (id, [x1, y1], [x2, y2], stops) =>
  el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1, y1, x2, y2 }, stops.map(([o, c, a = 1]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })).join(''));
export const radial = (id, [cx, cy], r, stops) =>
  el('radialGradient', { id, gradientUnits: 'userSpaceOnUse', cx, cy, r }, stops.map(([o, c, a = 1]) => el('stop', { offset: o, 'stop-color': c, 'stop-opacity': a })).join(''));
export const clip = (id, d) => el('clipPath', { id }, el('path', { d }));

/** A photograph through a round window: a plate of the book (plates.mjs) by its name, `wide` points across, moved so that the place
    (fx, fy) of it, in parts of its width and height, is in the middle. */
export function porthole(x, y, r, plate, { wide = r * 4.4, fx = 0.5, fy = 0.5, c = C.ink, w = 1, id = `ph-${plate}-${Math.round(x)}` } = {}) {
  return el('defs', {}, el('clipPath', { id }, el('circle', { cx: x, cy: y, r })))
    + `<image href="{{plate:${plate}}}" x="${n(x - fx * wide)}" y="${n(y - (fy * wide) / 1.5)}" width="${n(wide)}" height="${n(wide / 1.5)}" clip-path="url(#${id})" preserveAspectRatio="none"/>`
    + el('circle', { cx: x, cy: y, r: r + 3, fill: 'none', stroke: c, 'stroke-width': 0.35, 'stroke-opacity': 0.55 }) + el('circle', { cx: x, cy: y, r, fill: 'none', stroke: c, 'stroke-width': w });
}

/** The whole drawing. */
export const svg = (w, h, inner, { label, cls, x, y, style } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" width="${n(w)}pt" height="${n(h)}pt"${cls ? ` class="${cls}"` : ''}${label ? ` role="img" aria-label="${esc(label)}"` : ' aria-hidden="true"'}${x !== undefined || style ? ` style="${x !== undefined ? `position:absolute;left:${n(x)}pt;top:${n(y)}pt;` : ''}${style ?? ''}"` : ''}>${[].concat(inner).flat(9).join('')}</svg>`;
