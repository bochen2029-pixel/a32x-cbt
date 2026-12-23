// model.mjs: the craft as the page builds it (web/src/craft-parts.js and craft-shape.js, plain numbers), made ready for the
// pen: stood in a pose, cut open, taken apart, and the lines a draughtsman lays on a smooth skin worked out from the
// shape's own functions, so that they are as smooth as it is. MIT.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { orbit } from './flight.mjs';
import { el, n } from './pen.mjs';
import { VIEWS, drawn, stand } from './solid.mjs';

/** The craft's modules, from the page's sources; null where they are not (yet) plain geometry. */
export async function craftModel(dir = join(orbit, 'web', 'src')) {
  if (!existsSync(join(dir, 'craft-parts.js'))) return null;
  const at = (f) => pathToFileURL(join(dir, f)).href, parts = await import(at('craft-parts.js')), S = await import(at('craft-shape.js'));
  const { craft, glass } = parts.buildCraft(2), mesh = await import(at('craft-mesh.js')), sticks = existsSync(join(dir, 'pads.js')) ? await import(at('pads.js')) : null;   // sticks, throttles and pedals, once the page reads them
  return { craft, glass, S, mesh, sticks, bone: (p) => S.BONES[p.bone], stand: (state = {}, o = {}) => stand(craft, { matrices: S.pose(state), ...o }), pane: (state = {}, o = {}) => stand(glass, { matrices: S.pose(state), ...o }) };
}

/** The craft's own shadow, to be set down again and again along a path: `shape` goes once into the page's <defs>, and at(x, y, k, turn)
    puts it where the centre of mass is, k points a metre, turned by `turn` degrees counter-clockwise (its nose is to the right). */
export function shadow(model, id, { view = VIEWS.side, state = { gear: 0, probe: 0 } } = {}) {
  const r = drawn(model.stand(state), view, { k: 20, at: [0, 0], res: 3, folds: false });
  return { shape: `<path id="${id}" d="${r.outline}"/>`, at: (x, y, k, turn = 0, o = {}) => el('use', { href: `#${id}`, transform: `translate(${n(x)} ${n(y)}) rotate(${n(-turn)}) scale(${n(k / 20, 5)}${o.flip ? ` ${n(-k / 20, 5)}` : ''})`, fill: o.c ?? '#ffffff', 'fill-opacity': o.o, stroke: o.stroke, 'stroke-width': o.w === undefined ? undefined : (o.w * 20) / k }) };
}

/** Heights over the plan, as a map has them: the lines on the back where the skin is `step` metres higher than the last. */
export function heights(S, step = 0.25) {
  const out = [], dx = 0.12, dz = 0.06;
  for (let x = S.TAIL + 0.05; x < S.NOSE - 0.05; x += dx) for (let z = 0; z < S.SPAN / 2; z += dz) {
    if (z + dz > S.innerSpan(Math.min(S.NOSE - 0.06, x + dx)) || z + dz > S.innerSpan(x) || (x < S.HINGE && z > 2.7)) continue;
    const q = [[x, z], [x + dx, z], [x + dx, z + dz], [x, z + dz]], h = q.map(([a, b]) => S.topY(a, b)), lo = Math.min(...h), hi = Math.max(...h);
    for (let c = Math.ceil(lo / step) * step; c < hi; c += step) {
      const p = [];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if ((h[i] > c) !== (h[j] > c)) { let lo2 = 0, hi2 = 1; const at = (t) => [q[i][0] + (q[j][0] - q[i][0]) * t, q[i][1] + (q[j][1] - q[i][1]) * t]; for (let s = 0; s < 14; s++) { const t = (lo2 + hi2) / 2; if ((S.topY(...at(t)) > c) === (h[i] > c)) lo2 = t; else hi2 = t; } const [a, b] = at((lo2 + hi2) / 2); p.push([a, c, b]); } }   // the skin itself is asked, not a straight line between two places on it
      for (let i = 0; i + 1 < p.length; i += 2) for (const s of [1, -1]) out.push([p[i], p[i + 1]].map(([a, b, d]) => [a, b, d * s]));
    }
  }
  return out;
}
/** Cuts along the craft, z metres off its middle: the top of the skin there. */
export const cuts = (S, zs) => zs.map((z) => { const p = []; for (let x = S.TAIL + 0.02; x < S.NOSE; x += 0.1) if (Math.abs(z) < S.innerSpan(x) && !(x < S.HINGE && Math.abs(z) > 2.7)) p.push([x, S.topY(x, z), z]); return p; }).filter((p) => p.length > 1);
/** Sections across it at each x: the whole of the skin, over and under. */
export function sections(S, xs, { under = false } = {}) {
  return xs.flatMap((x) => { const w = S.innerSpan(x), n = 90, top = [], low = []; for (let i = -n; i <= n; i++) { const z = (w * i) / n; if (x < S.HINGE && Math.abs(z) > 2.7) continue; top.push([x, S.topY(x, z), z]); low.push([x, S.lowY(x, z), z]); } return under ? [top, low] : [top]; });
}
/** What the skin holds, cubic metres: the space between its top and its underside, summed over the plan. */
export function holds(S, d = 0.05) {
  let v = 0;
  for (let x = S.TAIL + d / 2; x < S.NOSE; x += d) for (let z = d / 2; z < S.innerSpan(x); z += d) { const q = S.surfaces(x, z); v += 2 * d * d * Math.max(0, q.top - q.bottom); }
  return v;
}
