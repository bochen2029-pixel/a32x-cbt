// boom-table.mjs — the craft's area at each metre from the nose, and how much of its planform is ahead, measured on the shape
// that is drawn (craft-shape.js) and written into core/boom_ray.cpp, which reckons the boom from them. Run it when the craft is
// redrawn: test/boom.test.mjs fails until it has been. node tools/boom-table.mjs [--dry] MIT.
import { readFileSync, writeFileSync } from 'node:fs';
import * as S from '../src/craft-shape.js';
import { length, sub } from '../src/frames.js';

const file = new URL('../../core/boom_ray.cpp', import.meta.url), N = 1500, STATIONS = 35;
const skin = (x) => { const s = S.halfSpan(x); let a = 0; for (let i = 0; i < N; i++) { const h = S.surfaces(x, -s + (2 * s * (i + 0.5)) / N); a += ((h.top - h.bottom) * 2 * s) / N; } return a; };
const fins = (x) => {   // two, as thick as they are drawn, and no more of them than stands clear of the body
  let a = 0;
  for (let i = 0; i < N; i++) {
    const h = (i + 0.5) / N, c = (S.finLeading(h) - x) / (S.finLeading(h) - S.finTrailing(h)), m = S.finAt(c, h);
    if (c <= 0 || c >= 1 || (x > S.TAIL && m[1] < S.topY(x, m[2]))) continue;
    a += (length(sub(S.finAt(c, h, 1), S.finAt(c, h, -1))) * S.FIN.height) / N;
  }
  return 2 * a;
};
const plan = (d) => { let a = 0; for (let i = 0; i < N; i++) a += (2 * S.halfSpan(S.NOSE - (d * (i + 0.5)) / N) * d) / N; return a; };
const whole = plan(S.NOSE - S.TAIL), stations = Array.from({ length: STATIONS }, (_, d) => d);
const TABLE = {
  AREA: stations.map((d) => { const x = S.NOSE - d; return x >= S.TAIL ? (d === 0 ? 0 : skin(x) + fins(x)) : 2 * Math.PI * S.BELL.exit ** 2 + fins(x); }).map((v) => v.toFixed(2)),
  PLAN: stations.map((d) => (S.NOSE - d >= S.TAIL ? plan(d) / whole : 1)).map((v) => v.toFixed(4)),
};
let src = readFileSync(file, 'utf8');
for (const [name, values] of Object.entries(TABLE)) {
  src = src.replace(new RegExp(`const double ${name}\\[STATIONS\\] = \\{([^}]*)\\}`), (all, old) => {
    const was = old.split(',').map((v) => v.trim()), first = `const double ${name}[STATIONS] = {`, pad = ' '.repeat(first.length);
    values.forEach((v, d) => { if (Number(v) !== Number(was[d])) console.log(`${name}, ${d} m from the nose: ${was[d]} -> ${v}`); });
    return `${first}${values.slice(0, 18).join(', ')},\n${pad}${values.slice(18).join(', ')}}`;
  });
}
if (!process.argv.includes('--dry')) writeFileSync(file, src);
