// airfield-math.js — the hour and the season of the field's own weather, in plain numbers (airfield-view.js draws it). MIT.

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// The morning's damp and mist, 0 to 1, by the Sun's height (its sine) and whether it is on its way up: thickest from first
// light until the Sun has stood over the field a while.
export function morning(sunUp, sunEast) {
  const up = Math.asin(Math.min(1, Math.max(-1, sunUp))) * 180 / Math.PI, day = smooth(-0.1, 0.25, sunEast);
  return { mist: day * smooth(-9, -3, up) * (1 - smooth(4, 11, up)), damp: 0.13 + 0.87 * day * smooth(-12, -4, up) * (1 - smooth(8, 24, up)) };
}
