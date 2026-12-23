// stars.mjs: the page's own stars (web/data/stars.js), laid out flat: right ascension as a part of the way round, the sine of the
// declination, and how bright, as a magnitude. MIT.

import { STARS } from '../../web/data/stars.js';
import { STAR_PACK } from '../../web/src/sky-model.js';
import { el } from './pen.mjs';

let all = null;
export function stars() {
  if (all) return all;
  const st = STAR_PACK.unpack(STARS); if (st.ra.length !== STARS.count) throw new Error('the stars are not all there');
  return (all = [...st.ra].map((ra, i) => ({ ra: ra / (2 * Math.PI), dec: Math.sin(st.dec[i]), mag: st.v[i] })));
}
export const COUNT = STARS.count;
/** A band of the whole sky down to magnitude `to`, across the box [x, y, w, h]; fade(x, y) 0 to 1 dims what stands behind something. */
export const band = ([x, y, w, h], { to = 4.6, fade = () => 1, size = 1 } = {}) => stars().filter((s) => s.mag < to).map((s) => { const cx = x + s.ra * w, cy = y + (0.5 - s.dec / 2) * h, o = Math.max(0.3, 1 - s.mag * 0.13) * fade(cx, cy); return o < 0.04 ? '' : el('circle', { cx, cy, r: Math.max(0.35, 1.5 - s.mag * 0.26) * size, fill: '#fff', 'fill-opacity': o }); }).join('');
