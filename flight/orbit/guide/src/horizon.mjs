// horizon.mjs: the line that runs through the whole manual. Every page has one, at one height, edge to edge:
// the horizon as a camera held level would see it from where the flight is on that page, through the manual's
// one lens, 60 degrees across. On runway 17C it is flat. It bends as the craft climbs, and in orbit it is the
// Earth's limb. On the Ring's floor it turns over, since there the ground rises ahead and behind; and it is flat
// again where the flight ends. The plates are shot through the same lens with the horizon at the same height
// (page.mjs, level), so that from a photograph to the drawing after it the horizon does not move. MIT.

export const RE = 6371000;          // m, the core's sphere (internal.h; frames.js)
export const ACROSS_DEG = 60;       // the lens, side to side
export const PAGE = { w: 864, h: 576 };   // the page, points: 12 by 8 inches
export const LINE_Y = 0.91;         // the horizon's middle, as a part of the page's height

const D2R = Math.PI / 180;

// How far below level the horizon lies from height h over a sphere: acos(R / (R + h)).
export function dip(h) { return Math.acos(RE / (RE + Math.max(0, h))); }

// The limb in a level camera's picture, a hyperbola: a point of it at angle a round from the middle is at
// X = tan a, Y = -tan(dip) sqrt(1 + X^2), in units of the lens's focal length. Returned as how far it hangs
// below its middle at a place x (-1 at the page's left edge, 1 at its right), in the page's points.
export function sag(h, x, w = PAGE.w, acrossDeg = ACROSS_DEG) {
  const half = Math.tan((acrossDeg / 2) * D2R), X = x * half;
  return (Math.tan(dip(h)) * (Math.sqrt(1 + X * X) - 1) * (w / 2)) / half;
}

// Inside the Ring the ground is the floor itself, a circle of radius R about the axis, seen from the side: a
// page is `span` metres of it, and it rises toward the page's edges.
export function rise(R, x, span, w = PAGE.w) {
  const s = (x * span) / 2;
  return ((R - Math.sqrt(R * R - s * s)) * w) / span;
}

// The Earth cut through, seen from the side: a page is `span` metres of it, and it falls away toward the page's edges.
export function fall(x, span, w = PAGE.w) { const s = (x * span) / 2; return ((RE - Math.sqrt(RE * RE - s * s)) * w) / span; }

// The line for a page: { h } outside, m over the ground; { ring: R, span, deep } on a floor R from the Ring's axis;
// { globe: span } the Earth from the side, a page `span` metres wide.
// Returns y(x) in points from the page's top, x in points from its left edge.
export function lineOf(where, { w = PAGE.w, y0 = LINE_Y * PAGE.h } = {}) {
  return (px) => {
    const x = (2 * px) / w - 1;
    if (where.globe) return y0 + fall(x, where.globe, w);
    if (where.ring) return y0 + (where.deep ? 0 : rise(where.ring, 1, where.span, w)) - rise(where.ring, x, where.span, w);   // deep: so much of the floor that it is held by its lowest place
    return y0 + sag(where.h ?? 0, x, w);
  };
}

// That line as an SVG path, a point every `step` points of the page, bled past both edges.
export function linePath(where, { w = PAGE.w, step = 8, bleed = 16, close = false, h = PAGE.h } = {}) {
  const y = lineOf(where, { w });
  const pts = [];
  for (let x = -bleed; x <= w + bleed; x += step) pts.push(`${x.toFixed(2)},${y(x).toFixed(3)}`);
  return `M${pts.join('L')}${close ? `L${w + bleed},${h + bleed}L${-bleed},${h + bleed}Z` : ''}`;
}
