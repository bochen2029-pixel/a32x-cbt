// panels.mjs: the cockpit's own displays, taken from the page as drawings. The displays are drawn on canvases by the
// page's own code; here every stroke, fill and word of theirs is written down as it is drawn and handed back as
// lines, so that the manual shows the instrument itself, to be zoomed into, and changes when it changes. The words
// and buttons round them are read off the page as they stand. Nothing here knows how a display works. MIT.

import { frames, key, launch, open, run } from './page.mjs';
import { C, el, esc, n } from './pen.mjs';

// Put into the page before anything of it runs: the canvas's calls, remembered per canvas while asked to.
const RECORDER = `(() => {
  const P = CanvasRenderingContext2D.prototype, log = new WeakMap(), st = new WeakMap();
  window.guideInk = { of: (canvas) => log.get(canvas) || [], begin: (canvas) => { log.set(canvas, []); }, on: true };
  const S = (c) => { let s = st.get(c); if (!s) st.set(c, s = { path: [], clip: null, stack: [] }); return s; };
  const ink = (c, o) => { let l = log.get(c.canvas); if (!l) log.set(c.canvas, l = []); if (l.length > 60000) l.splice(0, 30000); o.clip = S(c).clip; o.alpha = c.globalAlpha; l.push(o); };
  const m = (c) => c.getTransform(), p = (t, x, y) => [t.a * x + t.c * y + t.e, t.b * x + t.d * y + t.f], k = (t) => Math.hypot(t.a, t.b);
  const wrap = (name, f) => { const was = P[name]; if (was) P[name] = function (...a) { if (window.guideInk.on) { try { f.call(this, a, m(this)); } catch (e) { /* the page's drawing comes first */ } } return was.apply(this, a); }; };
  const style = (v) => (typeof v === 'string' ? v : v && v.guide ? v.guide : '#888888');
  wrap('beginPath', function () { S(this).path = []; });
  wrap('moveTo', function ([x, y], t) { S(this).path.push(['M', ...p(t, x, y)]); });
  wrap('lineTo', function ([x, y], t) { const q = S(this).path; q.push([q.length ? 'L' : 'M', ...p(t, x, y)]); });
  wrap('closePath', function () { S(this).path.push(['Z']); });
  const box = function ([x, y, w, h], t) { const q = S(this).path; q.push(['M', ...p(t, x, y)], ['L', ...p(t, x + w, y)], ['L', ...p(t, x + w, y + h)], ['L', ...p(t, x, y + h)], ['Z']); };
  wrap('rect', box);
  wrap('roundRect', function ([x, y, w, h, r], t) {
    const q = S(this).path, R = Math.min(Array.isArray(r) ? r[0] : r || 0, w / 2, h / 2) * k(t), a = (X, Y) => q.push(['A', R, 0, 1, ...p(t, X, Y)]), rr = R / k(t);
    q.push(['M', ...p(t, x + rr, y)], ['L', ...p(t, x + w - rr, y)]); a(x + w, y + rr); q.push(['L', ...p(t, x + w, y + h - rr)]); a(x + w - rr, y + h); q.push(['L', ...p(t, x + rr, y + h)]); a(x, y + h - rr); q.push(['L', ...p(t, x, y + rr)]); a(x + rr, y); q.push(['Z']);
  });
  wrap('arc', function ([x, y, r, a0, a1, ccw], t) {
    const q = S(this).path, R = r * k(t), at = (a) => p(t, x + r * Math.cos(a), y + r * Math.sin(a)), TAU = 2 * Math.PI;
    let d = a1 - a0;
    if (!ccw) { if (d >= TAU) d = TAU; else { d %= TAU; if (d < 0) d += TAU; } } else if (-d >= TAU) d = -TAU; else { d %= TAU; if (d > 0) d -= TAU; }
    q.push([q.length ? 'L' : 'M', ...at(a0)]);
    const flip = t.a * t.d - t.b * t.c < 0, parts = Math.max(1, Math.ceil(Math.abs(d) / (Math.PI * 0.99)));
    for (let i = 1; i <= parts; i++) q.push(['A', R, 0, (d > 0) !== flip ? 1 : 0, ...at(a0 + (d * i) / parts)]);
  });
  wrap('fill', function (a, t) { ink(this, { op: 'fill', path: S(this).path.slice(), c: style(this.fillStyle), rule: a[0] === 'evenodd' ? 'evenodd' : undefined }); });
  wrap('stroke', function (a, t) { ink(this, { op: 'stroke', path: S(this).path.slice(), c: style(this.strokeStyle), w: this.lineWidth * k(t), dash: this.getLineDash().map((v) => v * k(t)), cap: this.lineCap, join: this.lineJoin }); });
  const whole = function (f) { const s = S(this), was = s.path; s.path = []; f(); const q = s.path; s.path = was; return q; };
  wrap('fillRect', function (a, t) { const q = whole.call(this, () => box.call(this, a, t)); ink(this, { op: 'fill', path: q, c: style(this.fillStyle) }); });
  wrap('strokeRect', function (a, t) { const q = whole.call(this, () => box.call(this, a, t)); ink(this, { op: 'stroke', path: q, c: style(this.strokeStyle), w: this.lineWidth * k(t), dash: [] }); });
  wrap('clearRect', function ([x, y, w, h], t) { if (w * k(t) > this.canvas.width * 0.9 && h * k(t) > this.canvas.height * 0.9) log.set(this.canvas, []); });
  wrap('fillText', function ([str, x, y], t) { const f = this.font.match(/(?:(\\d+|bold|normal)\\s+)?([\\d.]+)px/) || []; ink(this, { op: 'text', str: String(str), at: p(t, x, y), turn: Math.atan2(t.b, t.a), size: (+f[2] || 10) * k(t), weight: f[1] || '400', align: this.textAlign, base: this.textBaseline, c: style(this.fillStyle), width: this.measureText(str).width * k(t) }); });
  wrap('drawImage', function (a, t) { const from = a[0]; if (!(from instanceof HTMLCanvasElement) || a.length !== 5) return; const [, x, y, w, h] = a; ink(this, { op: 'image', of: (log.get(from) || []).slice(), size: [from.width, from.height], at: p(t, x, y), k: [(w * k(t)) / from.width, (h * k(t)) / from.height] }); });
  wrap('clip', function (a, t) { const s = S(this); s.clip = { path: s.path.slice(), under: s.clip }; });
  wrap('save', function () { const s = S(this); s.stack.push(s.clip); });
  wrap('restore', function () { const s = S(this); if (s.stack.length) s.clip = s.stack.pop(); });
  for (const name of ['createRadialGradient', 'createLinearGradient']) { const was = P[name]; P[name] = function (...a) { const g = was.apply(this, a), add = g.addColorStop.bind(g); g.addColorStop = (o, c) => { if (!g.guide || o > 0.5) g.guide = c; add(o, c); }; return g; }; }
})();`;

// Read the page's own furniture: each box that can be seen, its colours, and each line of words in it.
const FURNITURE = `(() => {
  const out = [], seen = (e) => { const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.02; };
  const walk = (e) => {
    if (!(e instanceof HTMLElement) || !seen(e) || e.tagName === 'CANVAS' || e.tagName === 'STYLE' || e.tagName === 'SCRIPT') return;
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    const paint = c.backgroundColor !== 'rgba(0, 0, 0, 0)' || (parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none');
    if (paint && r.width > 0 && r.height > 0) out.push({ op: 'box', id: e.id || e.closest('[id]')?.id || '', x: r.left, y: r.top, w: r.width, h: r.height, r: parseFloat(c.borderTopLeftRadius) || 0, round: c.borderTopLeftRadius.includes('%'), c: c.backgroundColor, bw: parseFloat(c.borderTopWidth) || 0, bc: c.borderTopColor, turn: c.transform.startsWith('matrix(') && e.closest('.mark') && e.tagName === 'I' ? Math.atan2(...c.transform.slice(7, -1).split(',').slice(0, 2).map(Number).reverse()) : 0 });
    for (const k of e.childNodes) {
      if (k.nodeType === 1) { walk(k); continue; }
      if (k.nodeType !== 3 || !k.data.trim()) continue;
      const range = document.createRange(); let line = null;
      for (let i = 0; i < k.data.length; i++) {   // the words as they broke into lines
        range.setStart(k, i); range.setEnd(k, i + 1);
        const q = range.getClientRects()[0];
        if (!q || k.data[i] === '\\n') { line = null; continue; }
        if (!line || Math.abs(q.top - line.y) > 3) { line = { op: 'words', id: e.id || e.closest('[id]')?.id || '', str: '', x: q.left, y: q.top, h: q.height, w: 0, size: parseFloat(c.fontSize), weight: c.fontWeight, c: c.color, mono: /mono/i.test(c.fontFamily), track: parseFloat(c.letterSpacing) || 0 }; out.push(line); }
        line.str += k.data[i]; line.w = q.right - line.x;
      }
    }
  };
  const hud = document.getElementById('hud'); if (hud) walk(hud);
  const tour = document.getElementById('tour-caption'); if (tour && !hud.contains(tour)) walk(tour);
  return out;
})()`;

const DESK = { width: 1280, height: 853, deviceScaleFactor: 2, mobile: false };
const PHONE = { width: 390, height: 664, deviceScaleFactor: 3, mobile: true, screenWidth: 390, screenHeight: 844 };

// Where the displays are read: the flight brought there as the plates are, then what is on the glass.
export const READINGS = [
  { query: 'at=775', takes: [
    { name: 'screen', run: 'guide.level(0.12, 78, 0.91);' },   // through the manual's lens, as plates.mjs takes the picture behind it
    { name: 'map-ring', run: "o.command('approach'); guide.until('s.ringRange < 9000'); o.command('map');" }, { name: 'map-ground', keys: ['N'] }, { name: 'map-orbit', keys: ['N'] },   // near the Ring it opens on RING
  ] },
  { query: 'at=775', takes: [
    { name: 'reticle', run: "o.command('approach'); guide.until('s.portRange < 5'); o.command('dock'); guide.until('d.phase >= 3 && d.gap < 60', 5); o.command('crew'); o.core.sas(4); o.core.controls({ pitch: 0, roll: 0, yaw: 0, throttle: 0, tx: 0, ty: 1, tz: 0.4, gear: true, brake: 0 }); guide.step(75); guide.look('cockpit');" },
  ] },
  { query: 'at=775', takes: [
    { name: 'approach', run: "o.command('deck'); guide.until('k.phase >= 4', 50); guide.until('k.height < 330', 5); guide.look('chase', 0, 0.2, 110);" },
    { name: 'hover', run: "guide.until('k.phase >= 6', 5); o.command('crew'); o.core.controls({ pitch: 0, roll: 0.6, yaw: 0, throttle: 0.72, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }); guide.step(220); o.core.controls({ pitch: 0.3, roll: 0, yaw: 0, throttle: 0.5, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }); guide.step(40);" },
    { name: 'settled', run: "o.command('deck'); guide.until('k.phase >= 6', 5); o.command('crew'); o.core.controls({ pitch: 0, roll: 0, yaw: 0, throttle: 0.9, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }); guide.until('k.height > 13', 5); o.core.controls({ pitch: 0, roll: 0, yaw: 0, throttle: 0.5, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }); guide.step(300);" },   // and the same with everything where it should be
  ] },
  { query: 'at=150', takes: [
    { name: 'director', run: "o.command('crew'); o.ctx.input.hands.throttle = 0.9; o.core.controls({ pitch: -0.5, roll: 0.35, yaw: 0, throttle: 0.9, tx: 0, ty: 0, tz: 0, gear: false, brake: 0 }); guide.step(70); guide.look('cockpit');" },
  ] },
  { query: 'at=775', takes: [
    { name: 'final', run: "o.command('return'); guide.until('r.phase >= 7 && s.alt < 470', 10); o.command('crew'); o.core.controls({ pitch: 0.1, roll: 0.25, yaw: 0, throttle: 0.2, tx: 0, ty: 0, tz: 0, gear: true, brake: 0 }); guide.step(120); guide.look('cockpit');" },
  ] },
  { query: 'at=775', device: PHONE, takes: [{ name: 'phone', run: '' }] },
  { query: 'at=400', takes: [{ name: 'aloft', run: '' }] },   // six minutes into the climb: nothing on the instruments is nought
];

/** Read the displays. Returns { name: { w, h, ink: { canvasId: [...] }, furniture: [...], s, d, k, r } }. */
export async function readPanels({ pagePath, only = null, browserPath, log = console.log }) {
  const { browser, page, errors } = await launch({ browserPath }), out = {};
  try {
    await page.send('Page.enable');
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
    for (const set of READINGS) {
      if (only && !set.takes.some((t) => only.includes(t.name))) continue;
      const device = set.device ?? DESK;
      await open(page, pagePath, `q=low&${set.query}`, device);
      await run(page, 'guide.freeze(); guide.help(false);');
      for (const t of set.takes) {
        if (t.run) await run(page, t.run, 600_000);
        for (const k of t.keys ?? []) await key(page, k);
        await run(page, 'guide.quiet();');
        await frames(page, 5);
        await new Promise((r) => setTimeout(r, 250));
        await frames(page, 2);
        const got = JSON.parse(await page.evaluate(`JSON.stringify((() => {
          const o = window.orbitSketch, ink = {};
          for (const c of document.querySelectorAll('#hud canvas')) { const css = getComputedStyle(c), r = c.getBoundingClientRect(); if (css.display === 'none' || css.visibility === 'hidden') continue; const l = window.guideInk.of(c); if (l.length) ink[c.id] = { k: r.width / c.width, x: r.left, y: r.top, w: r.width, h: r.height, ops: l }; }
          return { w: innerWidth, h: innerHeight, ink, furniture: ${FURNITURE}, s: { ...o.core.s }, d: { ...o.core.dock }, k: { ...o.core.deck }, r: { ...o.core.ret } };
        })())`, 120_000));
        out[t.name] = got;
        log(`  read ${t.name}: ${got.furniture.length} pieces of furniture, ${Object.entries(got.ink).map(([k, v]) => `${k} ${v.ops.length}`).join(', ') || 'no canvas'}`);
      }
    }
    if (errors.length) throw new Error(`the page threw:\n  ${[...new Set(errors)].join('\n  ')}`);
    if (!only || only.includes('world')) {   // which Ring the page opens on when nobody says (orbit_ring_air.h, OC_WORLD_*)
      await open(page, pagePath, 'q=low', DESK);
      out.world = await page.evaluate("window.orbitSketch.core.ringAir && window.orbitSketch.core.ringAir.open > 0.5 ? 'open' : 'roofed'", 60_000);
      log(`  the page opens on the ${out.world} Ring`);
    }
    if (!only || only.includes('paint')) {   // what the page paints on the port's face and on the pads, before it is wrapped round them
      await open(page, pagePath, 'q=low&at=775', DESK);
      out.paint = JSON.parse(await page.evaluate(`JSON.stringify((() => {
        const got = [], seen = new Set();
        window.orbitSketch.ring.group.traverse((m) => { const c = m.material && m.material.map && m.material.map.image; if (!(c instanceof HTMLCanvasElement) || seen.has(c)) return; seen.add(c); const l = window.guideInk.of(c); if (l.length) got.push({ in: m.parent && m.parent.name || '', w: c.width, h: c.height, k: 1, x: 0, y: 0, ops: l }); });
        return got;
      })())`, 120_000));
      log(`  read what is painted: ${out.paint.map((q) => `${q.in || 'port'} ${q.w}x${q.h}, ${q.ops.length} strokes`).join('; ')}`);
    }
  } finally { await browser.close(); }
  return out;
}

// ---- what was read, as drawing ---------------------------------------------------------------------------
const d3 = (v) => n(v, 2);
const pathOf = (path, k, x, y) => path.map((s) => (s[0] === 'Z' ? 'Z' : s[0] === 'A' ? `A${d3(s[1] * k)} ${d3(s[1] * k)} 0 ${s[2]} ${s[3]} ${d3(s[4] * k + x)} ${d3(s[5] * k + y)}` : `${s[0]}${d3(s[1] * k + x)} ${d3(s[2] * k + y)}`)).join('');
const alphaOf = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return [c, 1]; const p = m[1].split(/[ ,/]+/).map(Number); return [`rgb(${p[0]},${p[1]},${p[2]})`, p[3] ?? 1]; };
let clips = 0;

/** A canvas's drawing, in CSS pixels from the page's top left. keep: a test of an op, to leave some out. */
export function ink(rec, { keep = () => true, faceSize = 0.94, bold = false } = {}) {
  const defs = [], seen = new Map();
  const clipOf = (c, k, x, y) => {
    if (!c) return null;
    const key = JSON.stringify(c.path).slice(0, 4000) + (c.under ? 'u' : '');
    if (!seen.has(key)) { const id = `ck${++clips}`; const under = clipOf(c.under, k, x, y); defs.push(`<clipPath id="${id}"${under ? ` clip-path="url(#${under})"` : ''}><path d="${pathOf(c.path, k, x, y)}"/></clipPath>`); seen.set(key, id); }
    return seen.get(key);
  };
  const draw = (ops, k, x, y) => ops.filter(keep).map((o) => {
    if (o.op === 'image') return draw(o.of, k * o.k[0], x + o.at[0] * k, y + o.at[1] * k);
    const [c, a] = alphaOf(o.c), clip = clipOf(o.clip, k, x, y), more = { 'clip-path': clip ? `url(#${clip})` : undefined };
    const op = a * (o.alpha ?? 1);
    if (o.op === 'text') {
      const px = o.at[0] * k + x, py = o.at[1] * k + y, s = o.size * k * faceSize, dy = o.base === 'middle' ? s * 0.35 : o.base === 'top' ? s * 0.8 : 0;
      return el('text', { x: px, y: py + dy, class: 'f-mono', 'font-size': s, fill: c, 'fill-opacity': op === 1 ? undefined : op, 'text-anchor': o.align === 'center' ? 'middle' : o.align === 'right' || o.align === 'end' ? 'end' : undefined, transform: Math.abs(o.turn) > 1e-3 ? `rotate(${n((o.turn * 180) / Math.PI)} ${n(px)} ${n(py)})` : undefined, ...more }, esc(o.str));
    }
    const d = pathOf(o.path, k, x, y);
    if (!d) return '';
    if (o.op === 'fill') return el('path', { d, fill: c, 'fill-opacity': op === 1 ? undefined : op, 'fill-rule': o.rule, ...more });
    return el('path', { d, fill: 'none', stroke: c, 'stroke-width': o.w * k, 'stroke-opacity': op === 1 ? undefined : op, 'stroke-dasharray': o.dash?.length ? o.dash.map((v) => d3(v * k)).join(' ') : undefined, 'stroke-linejoin': 'round', ...more });
  }).join('');
  const body = draw(rec.ops, rec.k, rec.x, rec.y);
  return (defs.length ? `<defs>${defs.join('')}</defs>` : '') + body;
}
/** The page's furniture, in CSS pixels. keep: a test of a piece. */
export function furniture(list, { keep = () => true } = {}) {
  return list.filter(keep).map((o) => {
    const [c, a] = alphaOf(o.c);
    if (o.op === 'box') {
      const [bc, ba] = alphaOf(o.bc), r = o.round ? Math.min(o.w, o.h) / 2 : Math.min(o.r, o.w / 2, o.h / 2), b = o.bw / 2;
      return el('rect', { x: o.x + b, y: o.y + b, width: Math.max(0, o.w - o.bw), height: Math.max(0, o.h - o.bw), rx: Math.max(0, r - b), fill: a ? c : 'none', 'fill-opacity': a, stroke: o.bw ? bc : 'none', 'stroke-width': o.bw || undefined, 'stroke-opacity': o.bw ? ba : undefined, transform: o.turn ? `rotate(45 ${n(o.x + o.w / 2)} ${n(o.y + o.h / 2)})` : undefined });
    }
    const s = o.size * (o.mono ? 0.93 : 0.98);
    return el('text', { x: o.x, y: o.y + o.h / 2 + s * 0.35, class: o.mono ? 'f-code' : 'f-text', 'font-size': s, 'font-weight': !o.mono && Number(o.weight) >= 600 ? 600 : undefined, fill: c, 'fill-opacity': a === 1 ? undefined : a, 'letter-spacing': o.track || undefined, 'xml:space': 'preserve', textLength: o.str.trim().length > 2 ? o.w : undefined, lengthAdjust: o.str.trim().length > 2 ? 'spacingAndGlyphs' : undefined }, esc(o.str));
  }).join('');
}
export { C };
