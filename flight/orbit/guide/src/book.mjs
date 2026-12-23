// book.mjs: the manual's pages, put together. A page is a fixed box of 864 by 576 points with one line across it
// (horizon.mjs), a sky over the line, and on the line, at its left, where the reader is in the book, and at its
// right, where the flight is on that page: time, height, speed and weight, from the core. MIT.

import { PAGE, RE, lineOf, linePath } from './horizon.mjs';
import { C, W, el, esc, glow, line, linear, n, stroke, svg } from './pen.mjs';

export const M = 44;                                    // the side margins, points
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const hex = (c) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const NIGHT = [6, 8, 12], ZENITH = [13, 34, 60], LOW = [56, 96, 137];   // the page by day on the runway: overhead, and at the horizon

// The clock on the reader's screen (hud.js: T+, from the brakes' release at 20 s).
export const clock = (t) => { const s = Math.round(t - 20), a = Math.abs(s), h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), p = (v) => String(v).padStart(2, '0'); return `T${s < 0 ? '−' : '+'}${h ? `${h}:` : ''}${p(m)}:${p(a % 60)}`; };
export const metres = (m, d) => { const a = Math.abs(m); return a >= 99950 ? `${(m / 1000).toFixed(d ?? 0)} km` : a >= 9995 ? `${(m / 1000).toFixed(d ?? 1)} km` : a >= 1000 ? `${thousands(Math.round(m))} m` : `${Math.round(m)} m`; };
export const thousands = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** A small whole number in words, for a sentence: 32 is thirty-two. */
export const say = (v) => { const n9 = Math.round(v), ones = ['nought', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], tens = [, , 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']; if (!(n9 >= 0 && n9 <= 99)) throw new Error(`${v} is not for words`); return n9 < 20 ? ones[n9] : tens[Math.floor(n9 / 10)] + (n9 % 10 ? `-${ones[n9 % 10]}` : ''); };
const speed = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} km/s` : `${v.toFixed(0)} m/s`);
/** A moment of the flight as the strip gives it. */
export const state = (m, { v } = {}) => [clock(m.t), metres(Math.max(0, m.alt - 3)), speed(v ?? (m.alt > 80000 ? m.vorb : m.tas)), `${m.g.toFixed(2)} g`];

// The air left over the page's height, as a part of the runway's: its pressure. The sky overhead is as bright.
const overhead = (where, air) => (where.ring || where.dark ? 0 : air(where.h ?? 0));

function heavens(p, air) {
  const { where, id } = p, y = lineOf(where)(PAGE.w / 2), k = overhead(where, air), d = linePath(where), below = linePath(where, { close: true });
  const top = hex(mix(NIGHT, ZENITH, k)), low = hex(mix(NIGHT, LOW, k));
  const tone = p.tone ?? (where.ring ? C.ring : k > 0.5 ? '#a9cdf0' : '#6fb2ff');
  const out = [], defs = [];
  defs.push(linear(`a-${id}`, [0, 0], [0, y], [[0, top], [0.45, hex(mix(NIGHT, mix(ZENITH, LOW, 0.22), k))], [1, low]]));
  out.push(el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: `url(#a-${id})` }));
  if (k < 0.5) {   // the light the line gives the page, once the sky gives none
    const s = p.light ?? (where.ring ? 0.11 : 0.15);
    defs.push(linear(`l-${id}`, [0, y], [0, y - 250], [[0, tone, s * (1 - k)], [0.3, tone, s * 0.36 * (1 - k)], [1, tone, 0]]));
    out.push(el('rect', { x: 0, y: y - 250, width: PAGE.w, height: 250 + 60, fill: `url(#l-${id})` }));
  }
  out.push(el('path', { d: below, fill: where.ring ? '#0b0a0a' : '#05070b' }));
  if (where.ring) {
    // the floor cut through: the hull forty metres under it, at the page's scale
    const s = PAGE.w / where.span, hull = 40 * s;
    defs.push(linear(`g-${id}`, [0, y - 34], [0, y + 34], [[0, tone, 0.3], [1, tone, 0.04]]));
    out.push(el('path', { d: below, fill: `url(#g-${id})` }));
    if (hull < 40) out.push(el('g', { transform: `translate(0 ${n(hull)})` }, stroke(d, { w: 0.35, c: tone, o: 0.6 })));
  } else {
    const deep = Math.min(48, 16 + 60 * (1 - k));
    defs.push(linear(`g-${id}`, [0, y], [0, y + deep], [[0, tone, 0.5 - 0.3 * k], [0.3, tone, 0.2 - 0.1 * k], [1, tone, 0.03]]));
    out.push(el('path', { d: below, fill: `url(#g-${id})` }));
  }
  out.push(glow(d, { w: 0.8, c: tone, reach: k > 0.5 ? 4 : 8, light: k > 0.5 ? 0.7 : 1 }));
  return svg(PAGE.w, PAGE.h, [el('defs', {}, defs.join('')), out.join('')]);
}

// Night let in at the corner a photograph's words stand in. The photograph itself is left alone.
function dusk(p) {
  const x = Number(/left:\s*([\d.]+)/.exec(p.at ?? '')?.[1] ?? 0) > 400 ? PAGE.w : 0, id = `d-${p.id}`;
  return svg(PAGE.w, PAGE.h, [el('defs', {}, `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="0" r="1" gradientTransform="translate(${x} 0) scale(560 400) translate(${-x} 0)"><stop offset="0" stop-color="#04060a" stop-opacity="${p.dusk ?? 0.72}"/><stop offset=".55" stop-color="#04060a" stop-opacity="${n((p.dusk ?? 0.72) * 0.62)}"/><stop offset="1" stop-color="#04060a" stop-opacity="0"/></radialGradient>`), el('rect', { x: 0, y: 0, width: PAGE.w, height: PAGE.h, fill: `url(#${id})` })]);
}

// The same, somewhere in the picture: a pool of night, dim: [x, y, rx, ry, how dark], round words that stand away from the corner.
function pool(p) { const [x, y, rx, ry, k = 0.6] = p.dim, id = `q-${p.id}`; return svg(PAGE.w, PAGE.h, [`<defs><radialGradient id="${id}"><stop offset="0" stop-color="#04060a" stop-opacity="${k}"/><stop offset="0.55" stop-color="#04060a" stop-opacity="${n(k * 0.72)}"/><stop offset="1" stop-color="#04060a" stop-opacity="0"/></radialGradient></defs>`, el('ellipse', { cx: x, cy: y, rx, ry, fill: `url(#${id})` })]); }

// On a photograph the same words stand level at its foot, on a little night of their own: the picture has a horizon already.
function foot(p, no) {
  const id = `f-${p.id}`, t = (x, str, face, size, anchor) => `<text x="${n(x)}" y="562" class="f-${face}" font-size="${size}" fill="${p.paper ? '#1b242c' : face === 'mono' && !anchor ? '#fff' : '#e3eaf0'}"${anchor ? ` text-anchor="${anchor}"` : ''}>${esc(str)}</text>`;
  return svg(PAGE.w, PAGE.h, [`<defs>${linear(id, [0, 476], [0, 576], [[0, '#04060a', 0], [0.62, '#04060a', 0.5], [1, '#04060a', 0.72]])}</defs>`, p.plate ? el('rect', { x: 0, y: 476, width: PAGE.w, height: 100, fill: `url(#${id})` }) : '', t(M, String(no), 'mono', 8.6), t(M + 22, p.partName ?? '', 'label', 9), p.now ? t(PAGE.w - M, [].concat(p.now).join('\u2003'), 'mono', 8.4, 'end') : ''], { cls: 'strip' });
}
// What stands on the line: the part and the page at the left, the flight's state at the right.
function strip(p, no) {
  if (p.plate || p.strip === 'level') return foot(p, no);
  const y = lineOf(p.where), pts = [];
  for (let x = 0; x <= PAGE.w; x += 16) pts.push([x, y(x) - 7]);
  const id = `w-${p.id}`, over = false;
  const t = (str, off, anchor, face, size, c) => `<text class="f-${face}" font-size="${size}" fill="${c}"${anchor === 'end' ? ' text-anchor="end"' : ''}><textPath href="#${id}" startOffset="${n(off)}">${esc(str)}</textPath></text>`;
  const long = line(pts), out = [el('defs', {}, el('path', { id, d: long }))];
  out.push(t(String(no), M, 'start', 'mono', 8.4, C.ink), t(p.partName ?? '', M + 22, 'start', 'label', 8.8, over ? '#dfe7ee' : C.soft));
  if (p.now) out.push(t([].concat(p.now).join('\u2003'), PAGE.w - M, 'end', 'mono', 8, over ? '#dfe7ee' : C.soft));
  return svg(PAGE.w, PAGE.h, out.join(''), { cls: 'strip' });
}

/** A whole-page layer of drawing. */
export const art = (inner, label) => svg(PAGE.w, PAGE.h, inner, { label });
/** Words in a box: x, y, w in points. */
export const words = (x, y, w, html, cls = '') => `<div class="t ${cls}" style="left:${n(x)}pt;top:${n(y)}pt;width:${n(w)}pt">${html}</div>`;
/** A number worth stopping at. kind: flown, chosen or limit. */
export const number = (x, y, v, u, label, { kind = 'flown', size = '', w = 150 } = {}) =>
  `<div class="n ${size}" style="left:${n(x)}pt;top:${n(y)}pt;width:${n(w)}pt"><div class="v">${v}${u ? `<small>${u}</small>` : ''}</div><div class="l ${kind}">${label}</div></div>`;
export const key = (k) => `<kbd>${k}</kbd>`;
export const steps = (x, y, w, list) => `<ol class="t steps" style="left:${n(x)}pt;top:${n(y)}pt;width:${n(w)}pt">${list.map((s) => `<li>${s}</li>`).join('')}</ol>`;
export const table = (x, y, w, rows, { cols } = {}) =>
  `<div class="t" style="left:${n(x)}pt;top:${n(y)}pt;width:${n(w)}pt"><table>${cols ? `<colgroup>${cols.map((c) => `<col style="width:${c}${typeof c === 'number' ? 'pt' : ''}">`).join('')}</colgroup>` : ''}${rows.map((r) => `<tr>${r.map((c) => (typeof c === 'string' && c.startsWith('<t') ? c : `<td>${c}</td>`)).join('')}</tr>`).join('')}</table></div>`;
/** Another page, by its name: its number is filled in when the book is bound, and a name there is not is refused. */
export const see = (id, words = 'page ') => `<a href="#${id}">${words}{{page:${id}}}</a>`;

export class Book {
  constructor({ air }) { this.air = air; this.pages = []; this.partName = ''; }
  part(name) { this.partName = name; return this; }
  /** One page. id; title; where: { h } or { ring, span }; now: the strip's right side; plate: a photograph's name;
      draw: layers of SVG; body: words. */
  page(p) {
    if (this.pages.some((q) => q.id === p.id)) throw new Error(`two pages named ${p.id}`);
    this.pages.push({ where: { h: 0 }, kind: p.plate ? 'plate' : 'page', partName: this.partName, draw: [], body: [], ...p });
    return this;
  }
  numberOf(id) { const i = this.pages.findIndex((p) => p.id === id); if (i < 0) throw new Error(`no page named ${id}`); return i + 1; }
  html({ css, plates, title, lang = 'en-GB', loose = false }) {   // loose: a part of the book on its own, for looking at
    for (const p of this.pages) if (p.late) Object.assign(p, p.late(this));   // pages that need the others' numbers
    const body = this.pages.map((p, i) => {
      const layers = [];
      if (p.plate) layers.push(`<img class="plate" src="${plates(p.plate)}" data-plate="${p.plate}" alt="${esc(p.alt ?? p.title)}">`);
      else if (!p.bare && !p.paper) layers.push(heavens(p, this.air));
      if (p.shade) layers.push(p.shade);
      else if (p.plate && p.title && p.id !== 'cover') layers.push(dusk(p));   // the sky a little darker behind the words
      if (p.dim) layers.push(pool(p));
      layers.push(...[].concat(p.draw));
      const head = p.title ? `<${p.level ?? (p.plate ? 'h1' : 'h2')}${p.at ? ` style="${p.at}"` : ''}>${p.titleHtml ?? esc(p.title)}</${p.level ?? (p.plate ? 'h1' : 'h2')}>` : '';
      return `<section class="page ${p.kind}${p.paper ? ' paper' : ''}${!p.plate && !p.bare && (p.bright || overhead(p.where, this.air) > 0.5) ? ' day' : ''}" id="${p.id}" data-title="${esc(p.title ?? p.id)}">${layers.join('')}${head}${[].concat(p.body).join('')}${p.strip === false ? '' : strip(p, i + 1)}</section>`;
    }).join('\n').replace(/\{\{plate:([a-z0-9-]+)\}\}/g, (_, name) => plates(name)).replace(/\{\{page:([a-z0-9-]+)\}\}/g, (_, id) => (loose && !this.pages.some((q) => q.id === id) ? '00' : String(this.numberOf(id))));
    return `<!doctype html>\n<html lang="${lang}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css}</style></head><body>\n${body}\n</body></html>\n`;
  }
}
export { C, PAGE, RE, W, esc };
