// check.mjs: what would make a page unfit to print, looked for in the laid-out page itself. It runs in the browser
// after the fonts and plates have loaded and returns a list of faults, each naming its page: letters over letters,
// letters off the page or on its line, letters too small to read at arm's length, a plate that is not there, a
// reference to nothing, a page without exactly one heading, words that run out of the box they were given. MIT.

export const RULES = { smallest: 7.4, overlap: 0.07, edge: 12 };

// The body of the check, as the browser runs it. rules: RULES; line: for each page's id, its line's y at 0..864 in
// steps of 16 points (null for a plate, whose horizon is a photograph).
export function inspect(rules, lines) {
  const faults = [], PT = 96 / 72;
  const quadOf = (el) => {   // a piece of SVG text's own box, turned as it is turned
    const b = el.getBBox(), m = el.getScreenCTM();
    if (!m || !b.width) return null;
    const p = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
    // from the letters' height, not the line's: a line box is a third taller than its letters
    const y0 = b.y + b.height * 0.2, y1 = b.y + b.height * 0.86;
    return [p(b.x, y0), p(b.x + b.width, y0), p(b.x + b.width, y1), p(b.x, y1)];
  };
  const area = (q) => Math.abs(q.reduce((s, [x, y], i) => { const [u, v] = q[(i + 1) % q.length]; return s + x * v - u * y; }, 0)) / 2;
  const turn = (q) => q.reduce((s, [x, y], i) => { const [u, v] = q[(i + 1) % q.length]; return s + x * v - u * y; }, 0) >= 0;
  const cut = (subject, clip) => {   // Sutherland and Hodgman
    let out = subject;
    const c = turn(clip) ? clip : [...clip].reverse();
    for (let i = 0; i < c.length && out.length; i++) {
      const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length], inside = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0, was = out;
      out = [];
      for (let j = 0; j < was.length; j++) {
        const p = was[j], q = was[(j + 1) % was.length], ip = inside(p), iq = inside(q);
        if (ip) out.push(p);
        if (ip !== iq) { const d1 = (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax), d2 = (bx - ax) * (q[1] - ay) - (by - ay) * (q[0] - ax), t = d1 / (d1 - d2); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
      }
    }
    return out;
  };
  document.querySelectorAll('.page').forEach((page, k) => {
    const box = page.getBoundingClientRect(), name = `page ${k + 1} (${page.id})`, before = faults.length;
    const say = (t) => faults.push(`${name}: ${t}`);
    const items = [];
    for (const el of page.querySelectorAll('svg text')) {
      const str = el.textContent.trim();
      if (!str) continue;
      const path = el.querySelector('textPath');
      if (path) { const r = el.getBoundingClientRect(); items.push({ str, q: [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]], strip: true, size: parseFloat(getComputedStyle(el).fontSize) }); continue; }
      const q = quadOf(el);
      if (q) items.push({ str, q, over: !!el.closest('[data-over]'), tiny: !!el.closest('[data-tiny]'), size: parseFloat(getComputedStyle(el).fontSize) * (Math.hypot(el.getScreenCTM().a, el.getScreenCTM().b) / PT) });
    }
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const host = node.parentElement;
      if (!node.data.trim() || host.closest('svg')) continue;
      const css = getComputedStyle(host), size = parseFloat(css.fontSize), range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width < 0.5) continue;
        const trim = Math.max(0, (r.height - size * 0.86) / 2);
        items.push({ str: node.data.trim(), q: [[r.left, r.top + trim], [r.right, r.top + trim], [r.right, r.bottom - trim], [r.left, r.bottom - trim]], size: size / PT, host: host.closest('.t, .n, h1, h2') ?? host, over: !!host.closest('[data-over]') });
      }
    }
    const short = (s) => (s.length > 34 ? `${s.slice(0, 32)}…` : s);
    for (const it of items) {
      const xs = it.q.map((p) => (p[0] - box.left) / PT), ys = it.q.map((p) => (p[1] - box.top) / PT);
      if (Math.min(...xs) < rules.edge || Math.max(...xs) > 864 - rules.edge || Math.min(...ys) < rules.edge || Math.max(...ys) > 576 - 5) say(`"${short(it.str)}" runs off the page`);
      if (it.size < rules.smallest && !it.tiny) say(`"${short(it.str)}" is ${it.size.toFixed(1)} pt, under ${rules.smallest}`);
      const y = lines[page.id];
      if (y && !it.strip && !it.over) {   // on the line, or in the strip that stands on it
        const at = (x) => y[Math.min(54, Math.max(0, Math.round(x / 16)))], x0 = Math.min(...xs), x1 = Math.max(...xs), low = Math.max(...ys), high = Math.min(...ys);
        for (const x of [x0, (x0 + x1) / 2, x1]) if (low > at(x) - 1 && high < at(x) + 1) { say(`"${short(it.str)}" lies on the line`); break; }
      }
    }
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.over || b.over || (a.host && a.host === b.host)) continue;
      const ax = a.q.map((p) => p[0]), bx = b.q.map((p) => p[0]), ay = a.q.map((p) => p[1]), by = b.q.map((p) => p[1]);
      if (Math.min(...ax) > Math.max(...bx) || Math.min(...bx) > Math.max(...ax) || Math.min(...ay) > Math.max(...by) || Math.min(...by) > Math.max(...ay)) continue;
      const c = cut(a.q, b.q);
      if (c.length > 2 && area(c) > rules.overlap * Math.min(area(a.q), area(b.q))) say(`"${short(a.str)}" and "${short(b.str)}" are on top of each other`);
    }
    for (const t of page.querySelectorAll('.t, .n')) if (t.scrollWidth > t.clientWidth + 1.5) say(`"${short(t.textContent.trim())}" is wider than its box`);
    for (const img of page.querySelectorAll('img')) if (!img.complete || !img.naturalWidth) say(`no plate "${img.dataset.plate}"`);
    for (const a of page.querySelectorAll('a[href^="#"]')) if (!document.getElementById(a.getAttribute('href').slice(1))) say(`a link to nothing: ${a.getAttribute('href')}`);
    if (/\{\{|undefined|NaN(?! or infinite)|\[object/.test(page.textContent)) say(`something was not filled in: "${short((page.textContent.match(/.{0,14}(\{\{|undefined|NaN|\[object).{0,14}/) || [''])[0])}"`);
    const heads = page.querySelectorAll('h1, h2').length;
    if (heads !== 1) say(`${heads} headings; a page has one`);
    page.classList.toggle('fault', faults.length > before);
  });
  const names = [...document.querySelectorAll('[id]')].map((e) => e.id), twice = names.filter((x, i) => names.indexOf(x) !== i);
  if (twice.length) faults.push(`the same name twice: ${[...new Set(twice)].join(', ')}`);
  return faults;
}
